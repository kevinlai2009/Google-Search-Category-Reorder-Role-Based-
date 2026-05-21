// ==UserScript==
// @name         Google Search Category Reorder (Role-Based)
// @namespace    http://tampermonkey.net/
// @version      3.0
// @description  利用 Accessibility 標籤 (role="list") 精準定位並排序 Google 搜尋列的標籤頁
// @author       You
// @match        *://*.google.com/search*
// @match        *://*.google.com.hk/search*
// @match        *://*.google.com.tw/search*
// @grant        none
// ==/UserScript==

(function() {
    'use strict';

    // 目標排序 (不包含「工具」，因為「工具」原生就在此列表外部的最後方)
    const ORDER = [
        "AI 模式",
        "全部",
        "圖片",
        "影片",
        "短片",
        "新聞",
        "地圖",
        "更多"
    ];

    // 從元素中精準提取標籤名稱
    function getTabName(element) {
        // 尋找內部只有文字的深層節點 (例如 <span class="R1QWuf">全部</span>)
        const elements = element.querySelectorAll('*');
        for (let el of elements) {
            if (el.childNodes.length === 1 && el.childNodes[0].nodeType === Node.TEXT_NODE) {
                const text = el.textContent.trim();
                if (ORDER.includes(text)) return text;
            }
        }
        // 備用方案：讀取最外層文字 (主要針對「更多」這種內部包著下拉選單的複雜結構)
        const rawText = element.textContent.trim();
        for (let name of ORDER) {
            if (rawText.startsWith(name)) return name;
        }
        return null;
    }

    function reorder() {
        // 鎖定包含所有標籤的橫列容器
        const listContainer = document.querySelector('div[role="list"]');
        if (!listContainer) return;

        // 避免重複執行造成無窮迴圈或閃爍
        if (listContainer.getAttribute('data-tamper-sorted') === 'true') return;

        // 獲取第一層的清單項目 (過濾掉下拉選單裡面的次級選項)
        const directListItems = Array.from(listContainer.children).filter(el => el.getAttribute('role') === 'listitem');

        const itemMap = {};
        directListItems.forEach(item => {
            const name = getTabName(item);
            if (name && !itemMap[name]) {
                itemMap[name] = item;
            }
        });

        // 如果連一個都沒抓到，說明這可能不是標準搜尋列，提早退出
        if (Object.keys(itemMap).length === 0) return;

        // 依據目標排序，把元素依序加回容器末端
        // 註：DOM 的 appendChild 如果遇上已存在的節點，會自動將其「移動」而非複製，保留原本的點擊事件
        ORDER.forEach(name => {
            if (itemMap[name]) {
                listContainer.appendChild(itemMap[name]);
            }
        });

        // 將不在 ORDER 中，但 Google 原生有提供的新按鈕，統一推到「更多」的前面 (避免覆蓋掉更多的下拉功能)
        directListItems.forEach(item => {
            const name = getTabName(item);
            if (!ORDER.includes(name)) {
                // 插入在最後一個子元素(目前是「更多」)之前
                listContainer.insertBefore(item, itemMap["更多"]);
            }
        });

        // 標記為已排序完成
        listContainer.setAttribute('data-tamper-sorted', 'true');
    }

    // Google 經常使用 AJAX 非同步載入內容，因此我們使用 MutationObserver 監控 DOM 變化
    const observer = new MutationObserver(() => {
        const listContainer = document.querySelector('div[role="list"]');
        // 只要發現列表存在且尚未被標記為 sorted，就執行排序
        if (listContainer && listContainer.getAttribute('data-tamper-sorted') !== 'true') {
            reorder();
        }
    });

    // 監聽整個頁面的變動
    observer.observe(document.body, { subtree: true, childList: true });

    // 腳本載入時嘗試執行一次
    reorder();

})();
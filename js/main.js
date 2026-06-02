// 诗韵阁 - 主程序逻辑（升级版）

// ===== 状态管理 =====
let currentTab = 'poems';
let filteredPoems = [...poems];
let filteredSentences = [...sentences];
let favorites = JSON.parse(localStorage.getItem('shiYunGeFavorites') || '[]');
let activeCategory = '全部';
let activeDynasty = '全部';
let activeEmotion = '全部';
let searchQuery = '';

// 无限滚动状态
const INITIAL_LOAD = 12;
const LOAD_MORE_COUNT = 8;
let displayedPoemsCount = 0;
let displayedSentencesCount = 0;
let isLoadingPoems = false;
let isLoadingSentences = false;

// 每日推荐
let dailyPoem1 = null;
let dailyPoem2 = null;
let dailySentence = null;

// 响应式状态
let isMobile = window.innerWidth <= 768;
let isTablet = window.innerWidth > 768 && window.innerWidth <= 1024;

// ===== DOM 加载完成后初始化 =====
document.addEventListener('DOMContentLoaded', () => {
  initResponsive();
  initDailyRecommendation();
  initNavigation();
  initSearch();
  initFilters();
  initRandomBtn();
  initScrollTop();
  initInfiniteScroll();
  renderPoems();
  renderSentences();
  updateFavoriteButtons();
});

// ===== 响应式初始化 =====
function initResponsive() {
  // 监听窗口大小变化
  window.addEventListener('resize', debounce(() => {
    const wasMobile = isMobile;
    isMobile = window.innerWidth <= 768;
    isTablet = window.innerWidth > 768 && window.innerWidth <= 1024;

    // 根据屏幕大小调整每页显示数量
    if (isMobile) {
      ITEMS_PER_PAGE = 6;
    } else if (isTablet) {
      ITEMS_PER_PAGE = 9;
    } else {
      ITEMS_PER_PAGE = 12;
    }

    // 如果从移动端切换到桌面端（或反之），重新渲染
    if (wasMobile !== isMobile) {
      renderPoems();
      renderSentences();
    }
  }, 250));

  // 初始设置
  if (isMobile) {
    ITEMS_PER_PAGE = 6;
  } else if (isTablet) {
    ITEMS_PER_PAGE = 9;
  }

  // 添加触摸事件支持
  initTouchEvents();
}

// ===== 防抖函数 =====
function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

// ===== 触摸事件支持 =====
function initTouchEvents() {
  // 为卡片添加触摸反馈
  document.addEventListener('touchstart', (e) => {
    const card = e.target.closest('.poem-card, .sentence-card, .daily-card');
    if (card) {
      card.style.transform = 'scale(0.98)';
    }
  }, { passive: true });

  document.addEventListener('touchend', (e) => {
    const card = e.target.closest('.poem-card, .sentence-card, .daily-card');
    if (card) {
      setTimeout(() => {
        card.style.transform = '';
      }, 150);
    }
  }, { passive: true });

  // 支持滑动关闭弹窗
  let touchStartY = 0;
  let touchStartX = 0;

  const modal = document.getElementById('modal-overlay');
  if (modal) {
    modal.addEventListener('touchstart', (e) => {
      touchStartY = e.touches[0].clientY;
      touchStartX = e.touches[0].clientX;
    }, { passive: true });

    modal.addEventListener('touchmove', (e) => {
      const touchY = e.touches[0].clientY;
      const touchX = e.touches[0].clientX;
      const diffY = touchY - touchStartY;
      const diffX = touchX - touchStartX;

      // 如果向下滑动超过 100px，且水平滑动不大，关闭弹窗
      if (diffY > 100 && Math.abs(diffX) < 50) {
        closeModal();
      }
    }, { passive: true });
  }
}

// ===== 每日推荐 =====
function initDailyRecommendation() {
  // 基于日期生成固定的随机索引
  const today = new Date();
  const dateString = `${today.getFullYear()}-${today.getMonth()}-${today.getDate()}`;
  const seed = hashString(dateString);

  const poemIndex1 = seed % poems.length;
  const poemIndex2 = (seed * 3 + 7) % poems.length;
  const sentenceIndex = (seed * 7) % sentences.length;

  dailyPoem1 = poems[poemIndex1];
  dailyPoem2 = poems[poemIndex2];
  dailySentence = sentences[sentenceIndex];

  renderDailyRecommendation();
}

function hashString(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // 转换为32位整数
  }
  return Math.abs(hash);
}

function renderDailyRecommendation() {
  const dateElement = document.getElementById('daily-date');
  const cardsContainer = document.getElementById('daily-cards');
  const toggleBtn = document.getElementById('daily-toggle-btn');
  const wrapper = document.getElementById('daily-cards-wrapper');

  const today = new Date();
  const dateStr = `${today.getFullYear()}年${today.getMonth() + 1}月${today.getDate()}日`;

  // 设置日期
  dateElement.textContent = dateStr;

  // 渲染卡片（2首诗词 + 1句名句）
  cardsContainer.innerHTML = `
    <div class="daily-card" onclick="showPoemModal(poems.find(p => p.id === ${dailyPoem1.id}))">
      <span class="daily-card-type">📜 诗词一</span>
      <h3 class="daily-card-title">${dailyPoem1.title}</h3>
      <div class="daily-card-author">${dailyPoem1.dynasty} · ${dailyPoem1.author}</div>
      <div class="daily-card-content">${dailyPoem1.content}</div>
      <div class="daily-card-meaning">💡 ${dailyPoem1.meaning}</div>
      <div class="daily-card-emotions">
        ${dailyPoem1.emotion.map(e => `<span class="emotion-tag">${e}</span>`).join('')}
      </div>
    </div>
    <div class="daily-card" onclick="showPoemModal(poems.find(p => p.id === ${dailyPoem2.id}))">
      <span class="daily-card-type">📜 诗词二</span>
      <h3 class="daily-card-title">${dailyPoem2.title}</h3>
      <div class="daily-card-author">${dailyPoem2.dynasty} · ${dailyPoem2.author}</div>
      <div class="daily-card-content">${dailyPoem2.content}</div>
      <div class="daily-card-meaning">💡 ${dailyPoem2.meaning}</div>
      <div class="daily-card-emotions">
        ${dailyPoem2.emotion.map(e => `<span class="emotion-tag">${e}</span>`).join('')}
      </div>
    </div>
    <div class="daily-card" onclick="showSentenceModal(sentences.find(s => s.id === ${dailySentence.id}))">
      <span class="daily-card-type">✨ 名句</span>
      <div class="daily-card-content" style="font-size: 1.1rem; text-align: center; padding: 0.8rem 0;">${dailySentence.content}</div>
      <div class="daily-card-author" style="text-align: center; font-style: italic;">—— ${dailySentence.source}</div>
      <div class="daily-card-meaning">💡 ${dailySentence.meaning}</div>
      <div class="daily-card-emotions">
        ${dailySentence.emotion.map(e => `<span class="emotion-tag">${e}</span>`).join('')}
      </div>
    </div>
  `;

  // 初始化折叠功能
  initDailyToggle();
}

// ===== 每日推荐折叠功能 =====
function initDailyToggle() {
  const toggleBtn = document.getElementById('daily-toggle-btn');
  const wrapper = document.getElementById('daily-cards-wrapper');

  if (!toggleBtn || !wrapper) return;

  // 检查本地存储的状态
  const isExpanded = localStorage.getItem('dailyExpanded') === 'true';

  if (isExpanded) {
    wrapper.classList.add('expanded');
    toggleBtn.classList.add('expanded');
    toggleBtn.querySelector('.toggle-text').textContent = '收起';
  }

  toggleBtn.addEventListener('click', () => {
    const currentlyExpanded = wrapper.classList.contains('expanded');

    if (currentlyExpanded) {
      wrapper.classList.remove('expanded');
      toggleBtn.classList.remove('expanded');
      toggleBtn.querySelector('.toggle-text').textContent = '展开';
      localStorage.setItem('dailyExpanded', 'false');
    } else {
      wrapper.classList.add('expanded');
      toggleBtn.classList.add('expanded');
      toggleBtn.querySelector('.toggle-text').textContent = '收起';
      localStorage.setItem('dailyExpanded', 'true');
    }
  });
}

// ===== 返回顶部功能 =====
function initScrollTop() {
  const scrollTopBtn = document.getElementById('scroll-top-btn');

  if (!scrollTopBtn) return;

  // 监听滚动事件
  let scrollTimeout;
  window.addEventListener('scroll', () => {
    clearTimeout(scrollTimeout);
    scrollTimeout = setTimeout(() => {
      if (window.scrollY > 300) {
        scrollTopBtn.classList.add('visible');
      } else {
        scrollTopBtn.classList.remove('visible');
      }
    }, 100);
  }, { passive: true });

  // 点击返回顶部
  scrollTopBtn.addEventListener('click', () => {
    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  });
}

// ===== 无限滚动 =====
function initInfiniteScroll() {
  const observerOptions = {
    root: null,
    rootMargin: '200px',
    threshold: 0.1
  };

  // 诗词加载更多观察器
  const poemsObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting && !isLoadingPoems) {
        loadMorePoems();
      }
    });
  }, observerOptions);

  // 名句加载更多观察器
  const sentencesObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting && !isLoadingSentences) {
        loadMoreSentences();
      }
    });
  }, observerOptions);

  // 观察加载指示器
  const poemsLoadMore = document.getElementById('poems-load-more');
  const sentencesLoadMore = document.getElementById('sentences-load-more');

  if (poemsLoadMore) poemsObserver.observe(poemsLoadMore);
  if (sentencesLoadMore) sentencesObserver.observe(sentencesLoadMore);
}

function loadMorePoems() {
  if (displayedPoemsCount >= filteredPoems.length) return;

  isLoadingPoems = true;
  const poemsLoadMore = document.getElementById('poems-load-more');
  if (poemsLoadMore) poemsLoadMore.style.display = 'flex';

  // 模拟加载延迟
  setTimeout(() => {
    const container = document.getElementById('poems-grid');
    const startIndex = displayedPoemsCount;
    const endIndex = Math.min(startIndex + LOAD_MORE_COUNT, filteredPoems.length);
    const newPoems = filteredPoems.slice(startIndex, endIndex);

    const newHTML = newPoems.map(poem => createPoemCardHTML(poem)).join('');
    container.insertAdjacentHTML('beforeend', newHTML);

    // 绑定新卡片的事件
    bindPoemCardEvents(container, startIndex);

    displayedPoemsCount = endIndex;
    isLoadingPoems = false;

    // 检查是否已显示全部
    if (displayedPoemsCount >= filteredPoems.length) {
      if (poemsLoadMore) poemsLoadMore.style.display = 'none';
      const noMore = document.getElementById('poems-no-more');
      if (noMore) noMore.style.display = 'block';
    }
  }, 300);
}

function loadMoreSentences() {
  if (displayedSentencesCount >= filteredSentences.length) return;

  isLoadingSentences = true;
  const sentencesLoadMore = document.getElementById('sentences-load-more');
  if (sentencesLoadMore) sentencesLoadMore.style.display = 'flex';

  // 模拟加载延迟
  setTimeout(() => {
    const container = document.getElementById('sentences-grid');
    const startIndex = displayedSentencesCount;
    const endIndex = Math.min(startIndex + LOAD_MORE_COUNT, filteredSentences.length);
    const newSentences = filteredSentences.slice(startIndex, endIndex);

    const newHTML = newSentences.map(sentence => createSentenceCardHTML(sentence)).join('');
    container.insertAdjacentHTML('beforeend', newHTML);

    // 绑定新卡片的事件
    bindSentenceCardEvents(container, startIndex);

    displayedSentencesCount = endIndex;
    isLoadingSentences = false;

    // 检查是否已显示全部
    if (displayedSentencesCount >= filteredSentences.length) {
      if (sentencesLoadMore) sentencesLoadMore.style.display = 'none';
      const noMore = document.getElementById('sentences-no-more');
      if (noMore) noMore.style.display = 'block';
    }
  }, 300);
}

// ===== 导航切换 =====
function initNavigation() {
  const navBtns = document.querySelectorAll('.nav-btn');
  navBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      switchTab(tab);
    });
  });
}

function switchTab(tab) {
  currentTab = tab;

  // 更新导航按钮状态
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });

  // 更新内容区域显示
  document.querySelectorAll('.content-area').forEach(area => {
    area.classList.toggle('active', area.id === `${tab}-content`);
  });

  // 重新渲染内容
  if (tab === 'poems') {
    renderPoems();
  } else if (tab === 'sentences') {
    renderSentences();
  } else if (tab === 'favorites') {
    renderFavorites();
  }
}

// ===== 搜索功能 =====
function initSearch() {
  const searchInput = document.getElementById('search-input');
  const searchBtn = document.getElementById('search-btn');

  searchBtn.addEventListener('click', () => {
    searchQuery = searchInput.value.trim();
    currentPoemPage = 1;
    currentSentencePage = 1;
    applyFilters();
  });

  searchInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      searchQuery = searchInput.value.trim();
      currentPoemPage = 1;
      currentSentencePage = 1;
      applyFilters();
    }
  });

  // 实时搜索（防抖）
  let debounceTimer;
  searchInput.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      searchQuery = searchInput.value.trim();
      currentPoemPage = 1;
      currentSentencePage = 1;
      applyFilters();
    }, 300);
  });
}

// ===== 筛选功能 =====
function initFilters() {
  renderFilterTags();
}

function renderFilterTags() {
  const categoryContainer = document.getElementById('category-filters');
  const dynastyContainer = document.getElementById('dynasty-filters');
  const emotionContainer = document.getElementById('emotion-filters');
  const sentenceEmotionContainer = document.getElementById('sentence-emotion-filters');

  // 渲染分类标签
  if (categoryContainer) {
    categoryContainer.innerHTML = categories.map(cat => `
      <button class="tag-btn ${cat === activeCategory ? 'active' : ''}" data-category="${cat}">
        ${cat}
      </button>
    `).join('');

    categoryContainer.querySelectorAll('.tag-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        activeCategory = btn.dataset.category;
        currentPoemPage = 1;
        renderFilterTags();
        applyFilters();
      });
    });
  }

  // 渲染朝代标签
  if (dynastyContainer) {
    dynastyContainer.innerHTML = dynasties.map(dyn => `
      <button class="tag-btn ${dyn === activeDynasty ? 'active' : ''}" data-dynasty="${dyn}">
        ${dyn}
      </button>
    `).join('');

    dynastyContainer.querySelectorAll('.tag-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        activeDynasty = btn.dataset.dynasty;
        currentPoemPage = 1;
        renderFilterTags();
        applyFilters();
      });
    });
  }

  // 渲染情感标签（诗词区）
  const displayEmotions = emotions.slice(0, 12); // 只显示前12个
  if (emotionContainer) {
    emotionContainer.innerHTML = displayEmotions.map(emo => `
      <button class="tag-btn ${emo === activeEmotion ? 'active' : ''}" data-emotion="${emo}">
        ${emo}
      </button>
    `).join('');

    emotionContainer.querySelectorAll('.tag-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        activeEmotion = btn.dataset.emotion;
        currentPoemPage = 1;
        renderFilterTags();
        applyFilters();
      });
    });
  }

  // 渲染情感标签（句子区）
  if (sentenceEmotionContainer) {
    sentenceEmotionContainer.innerHTML = displayEmotions.map(emo => `
      <button class="tag-btn ${emo === activeEmotion ? 'active' : ''}" data-emotion="${emo}">
        ${emo}
      </button>
    `).join('');

    sentenceEmotionContainer.querySelectorAll('.tag-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        activeEmotion = btn.dataset.emotion;
        currentSentencePage = 1;
        renderFilterTags();
        applyFilters();
      });
    });
  }
}

function applyFilters() {
  // 筛选诗词
  filteredPoems = poems.filter(poem => {
    const matchCategory = activeCategory === '全部' || poem.category === activeCategory;
    const matchDynasty = activeDynasty === '全部' || poem.dynasty === activeDynasty;
    const matchEmotion = activeEmotion === '全部' || poem.emotion.includes(activeEmotion);
    const matchSearch = !searchQuery ||
      poem.title.includes(searchQuery) ||
      poem.author.includes(searchQuery) ||
      poem.content.includes(searchQuery) ||
      poem.meaning.includes(searchQuery) ||
      poem.tags.some(tag => tag.includes(searchQuery)) ||
      poem.emotion.some(e => e.includes(searchQuery));
    return matchCategory && matchDynasty && matchEmotion && matchSearch;
  });

  // 筛选句子
  filteredSentences = sentences.filter(sentence => {
    const matchEmotion = activeEmotion === '全部' || sentence.emotion.includes(activeEmotion);
    const matchSearch = !searchQuery ||
      sentence.content.includes(searchQuery) ||
      sentence.source.includes(searchQuery) ||
      sentence.meaning.includes(searchQuery) ||
      sentence.tags.some(tag => tag.includes(searchQuery)) ||
      sentence.emotion.some(e => e.includes(searchQuery));
    return matchEmotion && matchSearch;
  });

  // 重新渲染
  if (currentTab === 'poems') {
    renderPoems();
  } else if (currentTab === 'sentences') {
    renderSentences();
  } else if (currentTab === 'favorites') {
    renderFavorites();
  }
}

// ===== 随机推荐 =====
function initRandomBtn() {
  const randomBtn = document.getElementById('random-btn');
  if (randomBtn) {
    randomBtn.addEventListener('click', () => {
      if (currentTab === 'poems' || currentTab === 'favorites') {
        const randomPoem = poems[Math.floor(Math.random() * poems.length)];
        showPoemModal(randomPoem);
      } else {
        const randomSentence = sentences[Math.floor(Math.random() * sentences.length)];
        showSentenceModal(randomSentence);
      }
    });
  }
}

// ===== 渲染诗词列表（瀑布流） =====
function renderPoems() {
  const container = document.getElementById('poems-grid');
  const loadMore = document.getElementById('poems-load-more');
  const noMore = document.getElementById('poems-no-more');

  // 重置状态
  displayedPoemsCount = 0;

  if (filteredPoems.length === 0) {
    container.innerHTML = `
      <div class="empty-state" style="column-span: all;">
        <div class="empty-icon">📭</div>
        <div class="empty-text">未找到匹配的诗词</div>
      </div>
    `;
    if (loadMore) loadMore.style.display = 'none';
    if (noMore) noMore.style.display = 'none';
    return;
  }

  // 初始加载
  const initialPoems = filteredPoems.slice(0, INITIAL_LOAD);
  container.innerHTML = initialPoems.map(poem => createPoemCardHTML(poem)).join('');

  // 绑定事件
  bindPoemCardEvents(container, 0);

  displayedPoemsCount = initialPoems.length;

  // 显示/隐藏加载指示器
  if (displayedPoemsCount >= filteredPoems.length) {
    if (loadMore) loadMore.style.display = 'none';
    if (noMore) noMore.style.display = 'block';
  } else {
    if (loadMore) loadMore.style.display = 'flex';
    if (noMore) noMore.style.display = 'none';
  }
}

function createPoemCardHTML(poem) {
  return `
    <div class="masonry-item">
      <div class="poem-card fade-in" data-id="${poem.id}">
        <button class="favorite-btn ${favorites.includes('poem-' + poem.id) ? 'active' : ''}"
                data-type="poem" data-id="${poem.id}" title="收藏">
          ❤️
        </button>
        <div class="poem-header">
          <h3 class="poem-title">${poem.title}</h3>
          <span class="poem-dynasty">${poem.dynasty}</span>
        </div>
        <div class="poem-author">👤 ${poem.author}</div>
        <div class="poem-content">${poem.content}</div>
        <div class="poem-emotions">
          ${poem.emotion.map(e => `<span class="emotion-tag-small">${e}</span>`).join('')}
        </div>
        <button class="poem-meaning-toggle" onclick="toggleMeaning(this, event)">
          <span class="arrow">▶</span> 查看释义
        </button>
        <div class="poem-meaning">${poem.meaning}</div>
        <div class="poem-tags">
          ${poem.tags.map(tag => `<span class="poem-tag">${tag}</span>`).join('')}
        </div>
      </div>
    </div>
  `;
}

function bindPoemCardEvents(container, startIndex) {
  const cards = container.querySelectorAll('.poem-card');
  cards.forEach((card, index) => {
    if (index < startIndex) return; // 跳过已绑定的卡片

    card.addEventListener('click', (e) => {
      if (e.target.closest('.favorite-btn') || e.target.closest('.poem-meaning-toggle')) return;
      const id = parseInt(card.dataset.id);
      const poem = poems.find(p => p.id === id);
      if (poem) showPoemModal(poem);
    });

    const favBtn = card.querySelector('.favorite-btn');
    if (favBtn) {
      favBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleFavorite('poem-' + favBtn.dataset.id);
        favBtn.classList.toggle('active');
      });
    }
  });
}

// ===== 切换释义显示 =====
function toggleMeaning(btn, event) {
  event.stopPropagation();
  const meaning = btn.nextElementSibling;
  btn.classList.toggle('expanded');
  meaning.classList.toggle('show');

  if (meaning.classList.contains('show')) {
    btn.innerHTML = '<span class="arrow">▶</span> 收起释义';
  } else {
    btn.innerHTML = '<span class="arrow">▶</span> 查看释义';
  }
}

// ===== 渲染句子列表（瀑布流） =====
function renderSentences() {
  const container = document.getElementById('sentences-grid');
  const loadMore = document.getElementById('sentences-load-more');
  const noMore = document.getElementById('sentences-no-more');

  // 重置状态
  displayedSentencesCount = 0;

  if (filteredSentences.length === 0) {
    container.innerHTML = `
      <div class="empty-state" style="column-span: all;">
        <div class="empty-icon">📭</div>
        <div class="empty-text">未找到匹配的句子</div>
      </div>
    `;
    if (loadMore) loadMore.style.display = 'none';
    if (noMore) noMore.style.display = 'none';
    return;
  }

  // 初始加载
  const initialSentences = filteredSentences.slice(0, INITIAL_LOAD);
  container.innerHTML = initialSentences.map(sentence => createSentenceCardHTML(sentence)).join('');

  // 绑定事件
  bindSentenceCardEvents(container, 0);

  displayedSentencesCount = initialSentences.length;

  // 显示/隐藏加载指示器
  if (displayedSentencesCount >= filteredSentences.length) {
    if (loadMore) loadMore.style.display = 'none';
    if (noMore) noMore.style.display = 'block';
  } else {
    if (loadMore) loadMore.style.display = 'flex';
    if (noMore) noMore.style.display = 'none';
  }
}

function createSentenceCardHTML(sentence) {
  return `
    <div class="masonry-item">
      <div class="sentence-card fade-in" data-id="${sentence.id}">
        <div class="sentence-content">${sentence.content}</div>
        <div class="sentence-source">—— ${sentence.source}</div>
        <div class="sentence-emotions">
          ${sentence.emotion.map(e => `<span class="emotion-tag-small">${e}</span>`).join('')}
        </div>
        <button class="poem-meaning-toggle" onclick="toggleSentenceMeaning(this, event)">
          <span class="arrow">▶</span> 查看释义
        </button>
        <div class="sentence-meaning">${sentence.meaning}</div>
        <div class="sentence-tags">
          ${sentence.tags.map(tag => `<span class="poem-tag">${tag}</span>`).join('')}
        </div>
      </div>
    </div>
  `;
}

function bindSentenceCardEvents(container, startIndex) {
  const cards = container.querySelectorAll('.sentence-card');
  cards.forEach((card, index) => {
    if (index < startIndex) return; // 跳过已绑定的卡片

    card.addEventListener('click', (e) => {
      if (e.target.closest('.poem-meaning-toggle')) return;
      const id = parseInt(card.dataset.id);
      const sentence = sentences.find(s => s.id === id);
      if (sentence) showSentenceModal(sentence);
    });
  });
}

function toggleSentenceMeaning(btn, event) {
  event.stopPropagation();
  const meaning = btn.nextElementSibling;
  btn.classList.toggle('expanded');
  meaning.classList.toggle('show');

  if (meaning.classList.contains('show')) {
    btn.innerHTML = '<span class="arrow">▶</span> 收起释义';
  } else {
    btn.innerHTML = '<span class="arrow">▶</span> 查看释义';
  }
}

// ===== 渲染分页器 =====
// ===== 渲染收藏列表 =====
function renderFavorites() {
  const container = document.getElementById('favorites-grid');

  const favoritePoems = poems.filter(p => favorites.includes('poem-' + p.id));
  const favoriteSentences = sentences.filter(s => favorites.includes('sentence-' + s.id));

  if (favoritePoems.length === 0 && favoriteSentences.length === 0) {
    container.innerHTML = `
      <div class="empty-state" style="column-span: all;">
        <div class="empty-icon">💝</div>
        <div class="empty-text">还没有收藏内容</div>
        <div class="empty-text" style="margin-top: 0.5rem; font-size: 0.9rem;">点击 ❤️ 收藏喜欢的诗词和句子</div>
      </div>
    `;
    return;
  }

  let html = '';

  if (favoritePoems.length > 0) {
    html += '<h2 style="column-span: all; color: var(--primary); margin-bottom: 1.5rem; font-size: 1.3rem;">📜 收藏的诗词</h2>';
    html += favoritePoems.map(poem => `
      <div class="masonry-item">
        <div class="poem-card fade-in" data-id="${poem.id}">
          <button class="favorite-btn active" data-type="poem" data-id="${poem.id}" title="取消收藏">❤️</button>
          <div class="poem-header">
            <h3 class="poem-title">${poem.title}</h3>
            <span class="poem-dynasty">${poem.dynasty}</span>
          </div>
          <div class="poem-author">👤 ${poem.author}</div>
          <div class="poem-content">${poem.content}</div>
          <div class="poem-emotions">
            ${poem.emotion.map(e => `<span class="emotion-tag-small">${e}</span>`).join('')}
          </div>
          <button class="poem-meaning-toggle" onclick="toggleMeaning(this, event)">
            <span class="arrow">▶</span> 查看释义
          </button>
          <div class="poem-meaning">${poem.meaning}</div>
          <div class="poem-tags">
            ${poem.tags.map(tag => `<span class="poem-tag">${tag}</span>`).join('')}
          </div>
        </div>
      </div>
    `).join('');
  }

  if (favoriteSentences.length > 0) {
    html += '<h2 style="column-span: all; color: var(--primary); margin: 2rem 0 1.5rem; font-size: 1.3rem;">✨ 收藏的句子</h2>';
    html += favoriteSentences.map(sentence => `
      <div class="masonry-item">
        <div class="sentence-card fade-in" data-id="${sentence.id}">
          <div class="sentence-content">${sentence.content}</div>
          <div class="sentence-source">—— ${sentence.source}</div>
          <div class="sentence-emotions">
            ${sentence.emotion.map(e => `<span class="emotion-tag-small">${e}</span>`).join('')}
          </div>
          <button class="poem-meaning-toggle" onclick="toggleSentenceMeaning(this, event)">
            <span class="arrow">▶</span> 查看释义
          </button>
          <div class="sentence-meaning">${sentence.meaning}</div>
          <div class="sentence-tags">
            ${sentence.tags.map(tag => `<span class="poem-tag">${tag}</span>`).join('')}
          </div>
        </div>
      </div>
    `).join('');
  }

  container.innerHTML = html;

  // 绑定事件
  container.querySelectorAll('.poem-card').forEach(card => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('.favorite-btn') || e.target.closest('.poem-meaning-toggle')) return;
      const id = parseInt(card.dataset.id);
      const poem = poems.find(p => p.id === id);
      if (poem) showPoemModal(poem);
    });
  });

  container.querySelectorAll('.favorite-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleFavorite('poem-' + btn.dataset.id);
      renderFavorites();
    });
  });

  container.querySelectorAll('.sentence-card').forEach(card => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('.poem-meaning-toggle')) return;
      const id = parseInt(card.dataset.id);
      const sentence = sentences.find(s => s.id === id);
      if (sentence) showSentenceModal(sentence);
    });
  });
}

// ===== 收藏功能 =====
function toggleFavorite(key) {
  const index = favorites.indexOf(key);
  if (index === -1) {
    favorites.push(key);
  } else {
    favorites.splice(index, 1);
  }
  localStorage.setItem('shiYunGeFavorites', JSON.stringify(favorites));
}

function updateFavoriteButtons() {
  document.querySelectorAll('.favorite-btn').forEach(btn => {
    const key = btn.dataset.type + '-' + btn.dataset.id;
    btn.classList.toggle('active', favorites.includes(key));
  });
}

// ===== 弹窗显示 =====
function showPoemModal(poem) {
  const modal = document.getElementById('modal-overlay');
  const content = document.getElementById('modal-content-inner');

  content.innerHTML = `
    <button class="modal-close" onclick="closeModal()">✕</button>
    <h2 class="modal-title">${poem.title}</h2>
    <div class="modal-meta">${poem.dynasty} · ${poem.author}</div>

    <div class="modal-section">
      <div class="modal-body">${poem.content}</div>
    </div>

    <div class="modal-section">
      <h3 class="modal-section-title">📖 诗词释义</h3>
      <div class="modal-meaning">${poem.meaning}</div>
    </div>

    <div class="modal-section">
      <h3 class="modal-section-title">💭 情感标签</h3>
      <div class="modal-emotions">
        ${poem.emotion.map(e => `<span class="emotion-tag">${e}</span>`).join('')}
      </div>
    </div>

    <div class="modal-section">
      <h3 class="modal-section-title">🏷️ 主题标签</h3>
      <div class="modal-tags">
        ${poem.tags.map(tag => `<span class="poem-tag">${tag}</span>`).join('')}
      </div>
    </div>

    <div class="modal-category">分类：${poem.category}</div>
  `;

  modal.classList.add('active');
  document.body.style.overflow = 'hidden';
}

function showSentenceModal(sentence) {
  const modal = document.getElementById('modal-overlay');
  const content = document.getElementById('modal-content-inner');

  content.innerHTML = `
    <button class="modal-close" onclick="closeModal()">✕</button>

    <div class="modal-section">
      <div class="modal-body" style="text-align: center; font-size: 1.3rem; border-left: none; background: linear-gradient(135deg, var(--rice-paper), white);">
        ${sentence.content}
      </div>
    </div>

    <div class="modal-meta" style="text-align: center; font-style: italic; margin-bottom: 2rem;">
      —— ${sentence.source}
    </div>

    <div class="modal-section">
      <h3 class="modal-section-title">📖 释义</h3>
      <div class="modal-meaning">${sentence.meaning}</div>
    </div>

    <div class="modal-section">
      <h3 class="modal-section-title">💭 情感标签</h3>
      <div class="modal-emotions">
        ${sentence.emotion.map(e => `<span class="emotion-tag">${e}</span>`).join('')}
      </div>
    </div>

    <div class="modal-section">
      <h3 class="modal-section-title">🏷️ 主题标签</h3>
      <div class="modal-tags">
        ${sentence.tags.map(tag => `<span class="poem-tag">${tag}</span>`).join('')}
      </div>
    </div>
  `;

  modal.classList.add('active');
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  const modal = document.getElementById('modal-overlay');
  modal.classList.remove('active');
  document.body.style.overflow = '';
}

// 点击遮罩层关闭弹窗
document.addEventListener('click', (e) => {
  if (e.target.id === 'modal-overlay') {
    closeModal();
  }
});

// ESC 键关闭弹窗
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeModal();
  }
});

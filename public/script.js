/**
 * 初始化平滑滚动 —— 为所有 # 锚点链接绑定平滑滚动事件
 */
function initSmoothScroll() {
    document.querySelectorAll('a[href^="#"]').forEach(function (anchor) {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            var target = document.querySelector(this.getAttribute('href'));
            if (target) {
                target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        });
    });
}

/**
 * 初始化导航栏滚动效果 —— 滚动超过 50px 时压缩导航栏
 */
function initNavbarScroll() {
    var navbar = document.querySelector('.navbar');

    window.addEventListener('scroll', function () {
        var scrolled = window.scrollY > 50;
        navbar.style.backgroundColor = scrolled
            ? 'rgba(22, 36, 71, 0.95)'   /* --primary-color 带透明度 */
            : 'var(--primary-color)';
        navbar.style.padding = scrolled ? '0.8rem 0' : '1rem 0';
    });
}

/**
 * 初始化卡片入场动画 —— 使用 IntersectionObserver 实现滚动渐显
 */
function initCardAnimation() {
    var cards = document.querySelectorAll('.project-card');

    var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
            if (entry.isIntersecting) {
                entry.target.style.opacity = '1';
                entry.target.style.transform = 'translateY(0)';
            }
        });
    }, { threshold: 0.1 });

    cards.forEach(function (card) {
        card.style.opacity = '0';
        card.style.transform = 'translateY(20px)';
        card.style.transition = 'opacity 0.5s ease, transform 0.5s ease';
        observer.observe(card);
    });
}

/* ---- 页面加载完成后初始化所有功能 ---- */
document.addEventListener('DOMContentLoaded', function () {
    initSmoothScroll();
    initNavbarScroll();
    initCardAnimation();
});

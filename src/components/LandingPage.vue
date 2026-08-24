<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import BrandLogo from './BrandLogo.vue'

const router = useRouter()
function enterEditor() {
  router.push('/editor')
}

const scrolled = ref(false)
function onScroll(e: Event) {
  scrolled.value = (e.target as HTMLElement).scrollTop > 12
}

const features = [
  {
    icon: 'M4 5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5z M13 3v5h5',
    title: '自由编排画布',
    desc: '模块可拖拽、可内联、可自由排布，像语雀一样自然书写。简历长什么样，你说了算。',
  },
  {
    icon: 'M12 3l1.9 4.6L19 9.2l-4.3 2.4L13.8 16 12 20l-1.8-4-4.3-2.4L13 9.2z',
    title: 'JD 智能优化',
    desc: '粘贴职位描述，自动解析 JD → 证据映射 → 缺口追问 → 简历重写，按匹配度精准打磨。',
  },
  {
    icon: 'M12 2a4 4 0 0 1 4 4v1a4 4 0 0 1-8 0V6a4 4 0 0 1 4-4z M16 14h.01 M8 14h.01 M12 17v4',
    title: '内置 AI 助手',
    desc: '生成、润色、评分、摘要一体化。简历数据始终只存于本机；仅当你主动使用 AI 时，内容才会发往你自填的模型服务商。',
  },
  {
    icon: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6 M9 13h6 M9 17h3',
    title: '多格式导出',
    desc: 'PDF / PNG / Word / HTML / Markdown 一键导出。矢量文字、清晰排版，所见即所得。',
  },
]

const values = [
  { k: '永久免费', d: '导出与核心功能不收费，无订阅墙。' },
  { k: '零水印', d: '导出的每一份简历都是纯净成品。' },
  { k: '无限次数', d: '想导几次导几次，没有任何额度限制。' },
  { k: '本地优先', d: '数据存于本机，隐私不离开你的设备。' },
]

const steps = [
  { t: '填写信息', d: '从模板起步，或空白画布自由书写你的经历。' },
  { t: '智能打磨', d: '用 JD 优化与 AI 助手，把经历对齐到目标岗位。' },
  { t: '一键导出', d: '选好格式导出，无水印、不限次、永久免费。' },
]

// 给正在失业或找工作的你，每天一句暖心的话（按日期轮换，同一天固定）。
const warmWords = [
  '今天也许没有回音，但你的坚持本身就有重量。',
  '投出的每一份简历，都是在为未来的自己铺路。',
  '慢一点没关系，对的机会值得等。',
  '你不是在“待业”，你是在认真挑选下一段人生。',
  '被拒绝的是某次匹配，不是你的价值。',
  '今天好好吃饭、好好睡，明天再战也不迟。',
  '你比上个月的自己，已经多走了很远。',
  '空窗期不是空白，是你重新认识自己的时间。',
  '面试官没看到的，是你深夜改稿的倔强。',
  '这一程难，但走过去你就多了一种底气。',
  '先照顾好自己，offer 会顺着状态找上门。',
  '你已经足够努力了，剩下的交给时间。',
  '今天的小进步，也是 progress。',
  '别拿别人的节奏，为难自己的旅程。',
  '你正在做的事，很多人想做却没敢开始。',
]
function todayWarmWord() {
  const now = new Date()
  // 以本地日期为种子，保证同一天同一句、每天轮换。
  const seed = now.getFullYear() * 1000 + (now.getMonth() + 1) * 31 + now.getDate()
  return warmWords[seed % warmWords.length]
}
const warmWord = todayWarmWord()
</script>

<template>
  <div class="landing" @scroll="onScroll">
    <!-- Nav -->
    <header class="landing-nav" :class="{ 'is-scrolled': scrolled }">
      <div class="landing-nav-inner">
        <button class="landing-brand" @click="(($event.currentTarget as HTMLElement).closest('.landing') as HTMLElement)?.scrollTo({ top: 0, behavior: 'smooth' })">
          <BrandLogo :size="24" gradient />
          闪聘
        </button>
        <nav class="landing-nav-links">
          <a href="#features">功能</a>
          <a href="#how">流程</a>
          <a href="#free">为什么免费</a>
        </nav>
        <button class="landing-cta-sm" @click="enterEditor()">打开编辑器</button>
      </div>
    </header>

    <main class="landing-main">
      <!-- Hero -->
      <section class="landing-hero">
        <span class="landing-eyebrow">简历编辑器 · 自由编排 · 永久免费</span>
        <h1 class="landing-title">
          把经历<span class="landing-title-accent">写成offer</span><br />
          像语雀一样自由，像作品集一样精致
        </h1>
        <p class="landing-sub">
          自由拖拽的画布、JD 智能优化、内置 AI 助手，以及 PDF / PNG / Word 多格式导出——
          所有核心功能<strong>永久免费、无水印、不限次数</strong>。
        </p>
        <div class="landing-hero-actions">
          <button class="landing-cta-lg" @click="enterEditor()">
            免费开始制作
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg>
          </button>
          <a class="landing-ghost" href="#features">看看能做什么</a>
        </div>
        <ul class="landing-pills">
          <li>✓ 永久免费</li>
          <li>✓ 零水印</li>
          <li>✓ 无限导出</li>
          <li>✓ 本地优先</li>
        </ul>

        <p class="landing-warm" aria-live="polite">
          <svg class="landing-warm-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z"/></svg>
          <span>{{ warmWord }}</span>
        </p>
      </section>

      <!-- Value props -->
      <section id="free" class="landing-values">
        <div v-for="v in values" :key="v.k" class="landing-value-card">
          <div class="landing-value-k">{{ v.k }}</div>
          <div class="landing-value-d">{{ v.d }}</div>
        </div>
      </section>

      <!-- Features -->
      <section id="features" class="landing-section">
        <h2 class="landing-h2">核心功能</h2>
        <p class="landing-h2-sub">为认真找工作的人打造，而非堆砌花哨控件。</p>
        <div class="landing-feature-grid">
          <article v-for="f in features" :key="f.title" class="landing-feature">
            <span class="landing-feature-icon">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path :d="f.icon"/></svg>
            </span>
            <h3>{{ f.title }}</h3>
            <p>{{ f.desc }}</p>
          </article>
        </div>
      </section>

      <!-- How it works -->
      <section id="how" class="landing-section landing-section-alt">
        <h2 class="landing-h2">三步拿到成品</h2>
        <div class="landing-steps">
          <div v-for="(s, i) in steps" :key="s.t" class="landing-step">
            <span class="landing-step-num">{{ i + 1 }}</span>
            <h3>{{ s.t }}</h3>
            <p>{{ s.d }}</p>
          </div>
        </div>
      </section>

      <!-- Final CTA -->
      <section class="landing-final">
        <h2 class="landing-final-title">现在就做一份属于你的简历</h2>
        <p class="landing-final-sub">免费、无水印、想导几次导几次。</p>
        <button class="landing-cta-lg" @click="enterEditor()">打开编辑器</button>
      </section>
    </main>

    <footer class="landing-footer">
      <span>闪聘 · 简历编辑器</span>
      <span class="landing-footer-muted">永久免费 · 本地优先 · 无水印导出</span>
    </footer>
  </div>
</template>

<style scoped>
.landing {
  position: fixed;
  inset: 0;
  overflow-y: auto;
  overflow-x: clip;
  background: var(--app-bg);
  color: var(--text-primary);
  font-family: var(--font-sans);
  -webkit-font-smoothing: antialiased;
}

/* Nav */
.landing-nav {
  position: sticky;
  top: 0;
  z-index: 10;
  padding: 14px 0;
  transition: background 0.2s ease, box-shadow 0.2s ease, backdrop-filter 0.2s ease;
}
.landing-nav.is-scrolled {
  background: rgba(238, 240, 242, 0.82);
  backdrop-filter: saturate(1.4) blur(10px);
  box-shadow: 0 1px 0 var(--hairline);
}
.landing-nav-inner {
  max-width: 1080px;
  margin: 0 auto;
  padding: 0 24px;
  display: flex;
  align-items: center;
  gap: 18px;
}
.landing-brand {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 17px;
  font-weight: 700;
  letter-spacing: -0.01em;
  background: none;
  border: none;
  color: var(--text-primary);
  cursor: pointer;
}
.landing-brand-dot {
  width: 12px; height: 12px;
  border-radius: 4px;
  background: linear-gradient(135deg, var(--primary-500), var(--primary-300));
  box-shadow: 0 2px 8px rgba(15, 126, 108, 0.35);
}
.landing-nav-links {
  display: flex;
  gap: 22px;
  margin-left: auto;
  font-size: 14px;
}
.landing-nav-links a {
  color: var(--text-secondary);
  text-decoration: none;
  transition: color 0.15s ease;
}
.landing-nav-links a:hover { color: var(--primary-600); }
.landing-cta-sm {
  padding: 8px 16px;
  border-radius: 999px;
  border: none;
  background: var(--primary-600);
  color: var(--primary-50);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: transform 0.15s ease, background 0.15s ease;
}
.landing-cta-sm:hover { background: var(--primary-700); transform: translateY(-1px); }

.landing-main { max-width: 1080px; margin: 0 auto; padding: 0 24px; }

/* Hero */
.landing-hero {
  padding: 72px 0 48px;
  text-align: center;
}
.landing-eyebrow {
  display: inline-block;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: var(--primary-600);
  background: var(--primary-50);
  border: 1px solid var(--hairline);
  padding: 6px 14px;
  border-radius: 999px;
  margin-bottom: 22px;
}
.landing-title {
  font-size: clamp(34px, 6vw, 60px);
  line-height: 1.05;
  letter-spacing: -0.03em;
  font-weight: 800;
  margin: 0 0 20px;
  color: var(--text-primary);
}
.landing-title-accent {
  background: linear-gradient(120deg, var(--primary-600), var(--primary-400));
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  color: transparent;
}
.landing-sub {
  max-width: 640px;
  margin: 0 auto 30px;
  font-size: clamp(15px, 2.2vw, 18px);
  line-height: 1.65;
  color: var(--text-secondary);
}
.landing-sub strong { color: var(--primary-700); font-weight: 700; }
.landing-hero-actions {
  display: flex;
  gap: 14px;
  justify-content: center;
  align-items: center;
  flex-wrap: wrap;
}
.landing-cta-lg {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 14px 26px;
  border-radius: 999px;
  border: none;
  background: linear-gradient(135deg, var(--primary-600), var(--primary-500));
  color: var(--primary-50);
  font-size: 16px;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 10px 28px -8px rgba(15, 126, 108, 0.55);
  transition: transform 0.16s ease, box-shadow 0.16s ease;
}
.landing-cta-lg:hover { transform: translateY(-2px); box-shadow: 0 16px 36px -10px rgba(15, 126, 108, 0.6); }
.landing-ghost {
  font-size: 15px;
  color: var(--text-secondary);
  text-decoration: none;
  padding: 14px 18px;
  transition: color 0.15s ease;
}
.landing-ghost:hover { color: var(--primary-600); }
.landing-pills {
  list-style: none;
  display: flex;
  gap: 10px;
  justify-content: center;
  flex-wrap: wrap;
  padding: 0;
  margin: 34px 0 0;
}
.landing-pills li {
  font-size: 13px;
  font-weight: 600;
  color: var(--primary-700);
  background: var(--primary-50);
  border: 1px solid var(--hairline);
  padding: 7px 14px;
  border-radius: 999px;
}

/* 每日暖心话 */
.landing-warm {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: 560px;
  margin: 26px auto 0;
  padding: 12px 18px;
  border-radius: 14px;
  background: linear-gradient(135deg, rgba(18, 156, 132, 0.08), rgba(43, 179, 154, 0.05));
  border: 1px solid var(--hairline);
  font-size: 14.5px;
  line-height: 1.55;
  color: var(--text-secondary);
  text-align: left;
  animation: landing-warm-in 0.6s ease both;
}
.landing-warm-icon {
  flex: none;
  color: var(--primary-500);
}
@keyframes landing-warm-in {
  from { opacity: 0; transform: translateY(6px); }
  to { opacity: 1; transform: translateY(0); }
}

/* Values */
.landing-values {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
  margin: 24px 0 56px;
}
.landing-value-card {
  padding: 20px;
  border-radius: 16px;
  background: var(--surface-color);
  border: 1px solid var(--hairline);
  box-shadow: var(--shadow-sm);
}
.landing-value-k {
  font-size: 17px;
  font-weight: 700;
  color: var(--primary-600);
  margin-bottom: 6px;
}
.landing-value-d { font-size: 13px; line-height: 1.6; color: var(--text-secondary); }

/* Sections */
.landing-section { padding: 48px 0; }
.landing-section-alt {
  margin: 0 -24px;
  padding: 56px 24px;
  background: var(--surface-sunken);
  border-top: 1px solid var(--hairline);
  border-bottom: 1px solid var(--hairline);
}
.landing-h2 {
  font-size: clamp(24px, 4vw, 34px);
  letter-spacing: -0.02em;
  font-weight: 800;
  text-align: center;
  margin: 0 0 8px;
  color: var(--text-primary);
}
.landing-h2-sub { text-align: center; color: var(--text-secondary); margin: 0 0 32px; font-size: 15px; }

.landing-feature-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.landing-feature {
  padding: 24px;
  border-radius: 16px;
  background: var(--surface-color);
  border: 1px solid var(--hairline);
  box-shadow: var(--shadow-sm);
  transition: transform 0.18s ease, box-shadow 0.18s ease;
}
.landing-feature:hover { transform: translateY(-3px); box-shadow: var(--shadow-md); }
.landing-feature-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px; height: 44px;
  border-radius: 12px;
  background: var(--primary-50);
  color: var(--primary-600);
  margin-bottom: 14px;
}
.landing-feature h3 { font-size: 17px; font-weight: 700; margin: 0 0 8px; color: var(--text-primary); }
.landing-feature p { font-size: 14px; line-height: 1.65; color: var(--text-secondary); margin: 0; }

/* Steps */
.landing-steps {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}
.landing-step {
  padding: 24px;
  border-radius: 16px;
  background: var(--surface-color);
  border: 1px solid var(--hairline);
}
.landing-step-num {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px; height: 30px;
  border-radius: 9px;
  background: linear-gradient(135deg, var(--primary-600), var(--primary-400));
  color: var(--primary-50);
  font-weight: 700;
  font-size: 14px;
  margin-bottom: 12px;
}
.landing-step h3 { font-size: 16px; font-weight: 700; margin: 0 0 6px; }
.landing-step p { font-size: 13.5px; line-height: 1.6; color: var(--text-secondary); margin: 0; }

/* Final CTA */
.landing-final { text-align: center; padding: 64px 0 72px; }
.landing-final-title { font-size: clamp(26px, 4.5vw, 38px); font-weight: 800; letter-spacing: -0.02em; margin: 0 0 10px; color: var(--text-primary); }
.landing-final-sub { color: var(--text-secondary); margin: 0 0 26px; font-size: 15px; }

/* Footer */
.landing-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  max-width: 1080px;
  margin: 0 auto;
  padding: 24px;
  border-top: 1px solid var(--hairline);
  font-size: 13px;
  color: var(--text-secondary);
}
.landing-footer-muted { color: var(--text-muted); }

/* Mobile floor */
@media (max-width: 860px) {
  .landing-values { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .landing-feature-grid { grid-template-columns: 1fr; }
  .landing-steps { grid-template-columns: 1fr; }
  .landing-nav-links { display: none; }
}
@media (max-width: 480px) {
  .landing-values { grid-template-columns: 1fr; }
  .landing-hero { padding: 48px 0 32px; }
  .landing-nav-inner { padding: 0 14px; gap: 10px; }
  .landing-brand { font-size: 15px; }
  .landing-cta-sm { padding: 7px 13px; font-size: 13px; }
  .landing-footer { flex-direction: column; align-items: flex-start; gap: 4px; }
  .landing-title { font-size: clamp(28px, 9vw, 38px); }
}

/* Reduced motion: disable hover lift */
@media (prefers-reduced-motion: reduce) {
  .landing-cta-sm,
  .landing-cta-lg,
  .landing-feature {
    transition: background 0.15s ease, box-shadow 0.18s ease;
  }
  .landing-cta-sm:hover,
  .landing-cta-lg:hover,
  .landing-feature:hover {
    transform: none;
  }
  .landing-warm { animation: none; }
}
</style>

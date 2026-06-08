<template>
  <div class="short-drama-page">
    <section class="short-drama-header glass-card">
      <div class="header-brand">
        <div class="brand-icon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
          </svg>
        </div>
        <div>
          <p class="eyebrow">AI Short Drama</p>
          <h1>AI 短剧生成</h1>
          <p class="subtitle">按页面完成项目创建、工作流生成和阶段产物查看。</p>
        </div>
      </div>
      <div class="header-actions">
        <router-link class="nav-button" to="/short-drama">项目列表</router-link>
        <router-link class="nav-button primary gradient-btn" to="/short-drama/new">新建项目</router-link>
        <router-link class="nav-button" to="/create">图片/视频创作</router-link>
      </div>
    </section>

    <div class="page-content">
      <router-view />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.short-drama-page {
  min-height: 100vh;
  padding: 24px;
  color: var(--text-primary);
}

.short-drama-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  max-width: 1280px;
  margin: 0 auto 28px;
  padding: 20px 24px;
  border-radius: var(--radius-lg);

  h1 {
    margin: 4px 0 8px;
    font-size: 2rem;
    line-height: 1.15;
    background: var(--accent-gradient);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
  }
}

.header-brand {
  display: flex;
  align-items: center;
  gap: 14px;
}

.brand-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border-radius: var(--radius-md);
  background: var(--accent-gradient-subtle);
  color: var(--accent-secondary);
  flex-shrink: 0;
}

.eyebrow {
  margin: 0;
  color: var(--accent-secondary);
  font-size: 0.72rem;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  font-weight: 600;
}

.subtitle {
  margin: 0;
  color: var(--text-secondary);
  font-size: 0.92rem;
}

.header-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  justify-content: flex-end;
  flex-shrink: 0;
}

.nav-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 38px;
  padding: 0 18px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  background: var(--bg-card-hover);
  color: var(--text-secondary);
  text-decoration: none;
  font-size: 0.88rem;
  transition: all var(--duration-fast) var(--ease-out);
  cursor: pointer;

  &.router-link-active,
  &:hover {
    border-color: var(--border-accent);
    color: var(--accent-secondary);
    background: var(--bg-card);
  }

  &.primary {
    border-color: transparent;
  }
}

.page-content {
  max-width: 1280px;
  margin: 0 auto;
}

@media (max-width: 860px) {
  .short-drama-page {
    padding: 16px;
  }

  .short-drama-header {
    flex-direction: column;
    align-items: flex-start;
    padding: 16px 18px;

    h1 {
      font-size: 1.6rem;
    }
  }

  .header-actions {
    justify-content: flex-start;
    margin-top: 4px;
  }
}
</style>

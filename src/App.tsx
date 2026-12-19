import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { HashRouter, Link, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import {
  Binary,
  Blocks,
  BookOpenText,
  BrainCircuit,
  Check,
  CloudOff,
  Compass,
  DoorOpen,
  Home,
  LoaderCircle,
  Monitor,
  Moon,
  Network,
  Sigma,
  Sun,
  UserRound,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { GameProvider, useGame, type ToastTone } from './core/store';
import { LABS, LAB_BY_ID } from './core/labs';
import { audioBus, sfx } from './core/audio';
import { levelInfo } from './core/story';
import type { LabId, ThemeSetting } from './core/types';
import { Modal } from './components/Modal';
import { ErrorBoundary } from './components/ErrorBoundary';
import SceneFX from './components/SceneFX';
import GuideBuddy from './components/GuideBuddy';
import { playSceneFx, sceneFxForPath } from './core/scenefx';

const Lobby = lazy(() => import('./pages/Lobby'));
const Story = lazy(() => import('./pages/Story'));
const Profile = lazy(() => import('./pages/Profile'));
const Gallery = lazy(() => import('./pages/Gallery'));
const PlayPage = lazy(() => import('./pages/PlayPage'));
const Admin = lazy(() => import('./pages/Admin'));
const MathLab = lazy(() => import('./pages/MathLab'));
const DataLab = lazy(() => import('./pages/DataLab'));
const NetworkLab = lazy(() => import('./pages/NetworkLab'));
const CognitiveLab = lazy(() => import('./pages/CognitiveLab'));
const RealityLab = lazy(() => import('./pages/RealityLab'));
const Workshop = lazy(() => import('./pages/Workshop'));

const LAB_ICONS: Record<LabId, typeof Sigma> = {
  math: Sigma,
  data: Binary,
  network: Network,
  cognition: BrainCircuit,
  reality: DoorOpen,
  workshop: Blocks,
};

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className={`brand ${compact ? 'brand-compact' : ''}`} aria-label="脑洞研究所大厅">
      <span className="brand-mark" aria-hidden="true">
        <span className="brand-core" />
      </span>
      {!compact && (
        <span className="brand-text">
          <strong>IDEA LAB</strong>
          <small>脑洞研究所</small>
        </span>
      )}
    </Link>
  );
}

function ThemeIcon({ theme }: { theme: ThemeSetting }) {
  if (theme === 'light') return <Sun size={17} />;
  if (theme === 'dark') return <Moon size={17} />;
  return <Monitor size={17} />;
}

function Sidebar() {
  const { state } = useGame();
  const level = levelInfo(state.progress.xp);
  const initial = (state.profile.name || '研').trim().slice(0, 1);
  const navItems = [
    { to: '/', label: '研究所大厅', icon: Home, end: true },
    { to: '/story', label: '主线档案', icon: BookOpenText },
    { to: '/gallery', label: '实验广场', icon: Compass },
    { to: '/profile', label: '研究员档案', icon: UserRound },
  ];
  return (
    <aside className="sidebar">
      <Brand />
      <nav className="side-nav" aria-label="主导航">
        {navItems.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `side-link ${isActive ? 'active' : ''}`}>
            <item.icon size={18} />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="side-section">
        <div className="side-section-title">
          实验室 <span>全部开放</span>
        </div>
        <nav className="side-labs" aria-label="实验室列表">
          {LABS.map((lab) => {
            const Icon = LAB_ICONS[lab.id];
            return (
              <NavLink
                key={lab.id}
                to={lab.route}
                className={({ isActive }) => `side-lab ${isActive ? 'active' : ''}`}
                style={{ ['--dot' as string]: lab.accent }}
              >
                <span className="side-lab-dot" />
                <Icon size={16} />
                <span className="side-lab-name">{lab.name}</span>
                <span className="side-lab-num">{lab.number}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>
      <div className="side-spacer" />
      <Link to="/profile" className="side-profile">
        <span className="avatar">{initial}</span>
        <span className="side-profile-text">
          <strong>{state.profile.name || '新研究员'}</strong>
          <small>
            Lv.{level.level} · {level.title}
          </small>
        </span>
      </Link>
      <div className="side-footnote">A Playground for Curious Minds</div>
    </aside>
  );
}

function Topbar() {
  const { state, saveStatus, updateProfile } = useGame();
  const location = useLocation();
  const initial = (state.profile.name || '研').trim().slice(0, 1);
  const title = useMemo(() => {
    const p = location.pathname;
    const labMatch = p.match(/^\/lab\/(\w+)/);
    if (labMatch && labMatch[1] in LAB_BY_ID) {
      const meta = LAB_BY_ID[labMatch[1] as LabId];
      return `${meta.number} ${meta.name}`;
    }
    if (p.startsWith('/story')) return '主线档案';
    if (p.startsWith('/gallery')) return '实验广场';
    if (p.startsWith('/play')) return '共享实验';
    if (p.startsWith('/profile')) return '研究员档案';
    if (p.startsWith('/admin')) return '内容管理';
    return '研究所大厅';
  }, [location.pathname]);

  const cycleTheme = () => {
    const order: ThemeSetting[] = ['system', 'light', 'dark'];
    const next = order[(order.indexOf(state.profile.theme) + 1) % order.length];
    updateProfile({ theme: next });
    sfx('toggle');
  };
  const themeLabel = state.profile.theme === 'system' ? '跟随系统' : state.profile.theme === 'light' ? '浅色模式' : '深色模式';

  return (
    <header className="topbar">
      <div className="topbar-mobile-brand">
        <Brand compact />
        <span className="topbar-mobile-title">{title}</span>
      </div>
      <div className="topbar-title">{title}</div>
      <div className="topbar-actions">
        <GuideBuddy />
        <span className={`save-pill save-${saveStatus}`} title="进度自动保存在此浏览器中">
          {saveStatus === 'saved' && <Check size={14} />}
          {saveStatus === 'saving' && <LoaderCircle size={14} className="spin" />}
          {saveStatus === 'error' && <CloudOff size={14} />}
          <span className="save-text">{saveStatus === 'saved' ? '已自动保存' : saveStatus === 'saving' ? '保存中' : '保存失败'}</span>
        </span>
        <button
          type="button"
          className="icon-btn"
          onClick={() => {
            const next = !state.profile.sound;
            updateProfile({ sound: next });
            if (next) {
              audioBus.unlock();
              sfx('toggle');
            }
          }}
          aria-label={state.profile.sound ? '关闭音效' : '开启音效'}
          title={state.profile.sound ? '音效：开' : '音效：关'}
        >
          {state.profile.sound ? <Volume2 size={17} /> : <VolumeX size={17} />}
        </button>
        <button type="button" className="icon-btn" onClick={cycleTheme} aria-label={`主题：${themeLabel}，点击切换`} title={`主题：${themeLabel}`}>
          <ThemeIcon theme={state.profile.theme} />
        </button>
        <Link to="/profile" className="topbar-avatar" aria-label="研究员档案">
          {initial}
        </Link>
      </div>
    </header>
  );
}

function MobileNav() {
  const items = [
    { to: '/', label: '大厅', icon: Home, end: true },
    { to: '/story', label: '主线', icon: BookOpenText },
    { to: '/lab/workshop', label: '工坊', icon: Blocks },
    { to: '/gallery', label: '广场', icon: Compass },
    { to: '/profile', label: '档案', icon: UserRound },
  ];
  return (
    <nav className="mobile-nav" aria-label="移动端导航">
      {items.map((item) => (
        <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `mobile-nav-item ${isActive ? 'active' : ''}`}>
          <item.icon size={20} />
          <span>{item.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

const TOAST_ICON: Record<ToastTone, string> = {
  info: 'i',
  success: '✓',
  evidence: '◈',
  achievement: '★',
  warn: '!',
  error: '×',
};

function ToastHost() {
  const { toasts, dismissToast } = useGame();
  return (
    <div className="toast-host" aria-live="polite" aria-atomic="false">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast-${t.tone}`} role="status">
          <span className="toast-mark">{TOAST_ICON[t.tone]}</span>
          <span className="toast-msg">{t.message}</span>
          <button type="button" className="toast-close" onClick={() => dismissToast(t.id)} aria-label="关闭通知">
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}

function Onboarding() {
  const { state, completeOnboarding } = useGame();
  const navigate = useNavigate();
  const [name, setName] = useState(state.profile.name);
  const [theme, setTheme] = useState<ThemeSetting>(state.profile.theme);
  const [step, setStep] = useState(0);
  const [finishing, setFinishing] = useState(false);
  if (state.profile.onboarded && !finishing) return null;

  const submit = () => {
    completeOnboarding(name, theme);
    audioBus.unlock();
    sfx('start');
    setFinishing(true);
    setStep(1);
  };

  const leaveTo = (path: string) => {
    setFinishing(false);
    navigate(path);
  };

  return (
    <Modal
      open={!state.profile.onboarded || finishing}
      onClose={() => setFinishing(false)}
      dismissible={false}
      size="md"
      testId="onboarding-modal"
      eyebrow={step === 0 ? 'NEW RESEARCHER ACCESS' : 'ACCESS GRANTED'}
    >
      {step === 0 ? (
        <div className="onboarding">
          <div className="onboarding-orb" aria-hidden="true">
            <span className="orb-core" />
            <span className="orb-ring ring-a" />
            <span className="orb-ring ring-b" />
          </div>
          <h2 className="onboarding-title">欢迎来到脑洞研究所</h2>
          <p className="onboarding-lead">
            这里是一间可以随便玩的研究所：六间实验室、一个能走进去的平行世界，还有一台能自己拼实验的工坊。不用懂技术，也不用按顺序来。
          </p>
          <div className="onboarding-perks" aria-label="在这里你可以">
            <span><Check size={13} /> 六间实验室全开</span>
            <span><Check size={13} /> 不会点有助手</span>
            <span><Check size={13} /> 做错随时重来</span>
          </div>
          <label className="field">
            <span>给自己起个名字</span>
            <input
              className="input input-lg"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="随便写一个，留空也行"
              maxLength={16}
              autoFocus
              data-testid="onboarding-name"
              onKeyDown={(e) => {
                if (e.key === 'Enter') submit();
              }}
            />
            <small className="field-help">不用写真名，之后在「研究员档案」里随时能改。</small>
          </label>
          <div className="field">
            <span>界面主题</span>
            <div className="segmented theme-segment" role="radiogroup" aria-label="界面主题">
              {(
                [
                  ['system', '跟随系统', Monitor],
                  ['light', '浅色', Sun],
                  ['dark', '深色', Moon],
                ] as const
              ).map(([id, label, Icon]) => (
                <button key={id} type="button" role="radio" aria-checked={theme === id} className={theme === id ? 'active' : ''} onClick={() => setTheme(id)}>
                  <Icon size={15} /> {label}
                </button>
              ))}
            </div>
          </div>
          <button type="button" className="btn btn-primary btn-lg btn-block" onClick={submit} data-testid="onboarding-submit">
            进入研究所
          </button>
          <p className="onboarding-note">点一下就能开始，不需要邮箱或手机号。进度会自动保存在当前浏览器。</p>
        </div>
      ) : (
        <div className="onboarding onboarding-done">
          <div className="onboarding-orb small" aria-hidden="true">
            <span className="orb-core" />
          </div>
          <div className="eyebrow">IDEA · 第一幕</div>
          <h2 className="onboarding-title">欢迎，{state.profile.name || '研究员'}</h2>
          <p className="onboarding-lead">
            你已经进来了。六间实验室全部开着，没有等级门槛，也不会扣分。不知道点哪里，就找页面右上角的「不会点？」按钮（手机上叫「帮我」），它会一步一步告诉你。
          </p>
          <div className="onboarding-paths">
            <button
              type="button"
              className="path-card"
              onClick={() => {
                leaveTo('/lab/math?tab=function');
              }}
              data-testid="onboarding-math"
            >
              <strong>先玩 1 分钟</strong>
              <span>去数学实验室，点一下按钮就画出一条曲线。</span>
            </button>
            <button
              type="button"
              className="path-card"
              onClick={() => {
                leaveTo('/story');
              }}
              data-testid="onboarding-story"
            >
              <strong>先听故事</strong>
              <span>打开主线档案，认识 IDEA、林栖和那张奇怪的打印纸。</span>
            </button>
          </div>
          <button type="button" className="btn btn-primary btn-block" onClick={() => leaveTo('/')} data-testid="onboarding-lobby">
            先随便看看（进大厅）
          </button>
          <p className="onboarding-note">页面右上角的「不会点？」（手机上叫「帮我」）随时可以问；所有选择以后都能改，也可以回看。</p>
        </div>
      )}
    </Modal>
  );
}

function AppShell() {
  const { state, updateProfile } = useGame();
  const location = useLocation();
  const firstPathRef = useRef(true);

  // Titanfall-style dive card between rooms / labs. Non-blocking and skipped for reduced motion.
  useEffect(() => {
    if (firstPathRef.current) {
      firstPathRef.current = false;
      return;
    }
    const fx = sceneFxForPath(location.pathname);
    if (!fx) return;
    playSceneFx(fx);
    if (document.documentElement.dataset.reduceMotion !== 'true') sfx('warp');
  }, [location.pathname]);

  // Resolve and apply theme; follow OS changes in "system" mode.
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const resolved = state.profile.theme === 'system' ? (mq.matches ? 'dark' : 'light') : state.profile.theme;
      document.documentElement.dataset.theme = resolved;
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', resolved === 'dark' ? '#07090d' : '#f5f5f7');
    };
    apply();
    if (state.profile.theme !== 'system') return;
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [state.profile.theme]);

  // Reduce motion from setting or OS preference.
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => {
      document.documentElement.dataset.reduceMotion = state.profile.reduceMotion || mq.matches ? 'true' : 'false';
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [state.profile.reduceMotion]);

  // Audio enablement and ambient scene.
  useEffect(() => {
    audioBus.setEnabled(state.profile.sound);
  }, [state.profile.sound]);

  useEffect(() => {
    if (location.pathname === '/') audioBus.setAmbient('lobby');
    else if (location.pathname.startsWith('/lab/reality')) audioBus.setAmbient('reality');
    else audioBus.setAmbient(null);
    return () => audioBus.setAmbient(null);
  }, [location.pathname]);

  // Unlock audio after first gesture in this tab.
  useEffect(() => {
    const unlock = () => audioBus.unlock();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Scroll to top when navigating to a different page.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname]);

  const isReality = location.pathname.startsWith('/lab/reality');
  const isAdmin = location.pathname.startsWith('/admin');

  return (
    <div className="app-shell">
      <Sidebar />
      <div className="main-col">
        <Topbar />
        <main className="page" id="main-content">
          <Suspense
            fallback={
              <div className="page-loader">
                <LoaderCircle className="spin" size={22} /> 正在接入实验室…
              </div>
            }
          >
            <div key={location.pathname} className={`route-view ${isReality ? 'route-reality' : ''}`}>
              <Routes>
                <Route path="/" element={<Lobby />} />
                <Route path="/story" element={<Story />} />
                <Route path="/gallery" element={<Gallery />} />
                <Route path="/play" element={<PlayPage />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/admin" element={<Admin />} />
                <Route path="/lab/math" element={<MathLab />} />
                <Route path="/lab/data" element={<DataLab />} />
                <Route path="/lab/network" element={<NetworkLab />} />
                <Route path="/lab/cognition" element={<CognitiveLab />} />
                <Route path="/lab/reality" element={<RealityLab />} />
                <Route path="/lab/workshop" element={<Workshop />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </div>
          </Suspense>
        </main>
        {!isAdmin && <MobileNav />}
      </div>
      <SceneFX />
      <ToastHost />
      <Onboarding />
    </div>
  );
}

function NotFound() {
  const { updateProfile } = useGame();
  void updateProfile;
  return (
    <div className="notfound">
      <div className="eyebrow">404 · UNINDEXED ROOM</div>
      <h1>这间实验室不在当前现实索引里</h1>
      <p>也许它在 γ 现实里。先回到研究所大厅，再选一条能走通的路。</p>
      <Link to="/" className="btn btn-primary">
        返回研究所大厅
      </Link>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <GameProvider>
        <HashRouter>
          <AppShell />
        </HashRouter>
      </GameProvider>
    </ErrorBoundary>
  );
}

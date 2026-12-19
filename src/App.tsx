import { useEffect, useMemo, useRef, useState } from 'react';
import { HashRouter, Link, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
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
import GuideBuddy from './components/GuideBuddy';
import InstituteField from './components/InstituteField';
import { navigateWithGate, setGateNavigator } from './core/cinematic';
import Lobby from './pages/Lobby';
import Story from './pages/Story';
import Profile from './pages/Profile';
import Gallery from './pages/Gallery';
import PlayPage from './pages/PlayPage';
import Admin from './pages/Admin';
import MathLab from './pages/MathLab';
import DataLab from './pages/DataLab';
import NetworkLab from './pages/NetworkLab';
import CognitiveLab from './pages/CognitiveLab';
import RealityLab from './pages/RealityLab';
import Workshop from './pages/Workshop';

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
    >
      <div className="onboarding onboarding-v2">
        <div className="invite-visual" aria-hidden="true" style={{ backgroundImage: `url(${import.meta.env.BASE_URL}art/atrium.jpg)` }}>
          <div className="invite-aperture">
            <span className="invite-ring ring-1" />
            <span className="invite-ring ring-2" />
            <span className="invite-ring ring-3" />
            <span className="invite-core" />
          </div>
          <div className="invite-transmission">
            <i />
            <span>UNFINISHED PROTOCOL · SIGNAL 07</span>
          </div>
        </div>

        {step === 0 ? (
          <div className="invite-card">
            <div className="eyebrow">IDEA RESEARCH INSTITUTE · 未署名邀请</div>
            <h2 className="onboarding-title">
              今晚，<span>门没锁。</span>
            </h2>
            <p className="onboarding-lead">
              三年前，IDEA 研究所只剩下一张没填完的登记表。今晚它把所有灯都打开了。六间实验室、一个能走进去的观测站、一台能把想法搭成实验的工坊，你想先进哪间都行。
            </p>
            <label className="field">
              <span>研究员代号</span>
              <input
                className="input input-lg"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="写一个代号。留空也行，IDEA 会替你记着。"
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
            <button type="button" className="btn btn-primary btn-lg btn-block onboarding-enter" onClick={submit} data-testid="onboarding-submit">
              接入 IDEA <ArrowRight size={18} />
            </button>
            <p className="onboarding-note">不用邮箱或手机号，进度只存在这台设备上。找不到路时，点右上角的「引路」。</p>
          </div>
        ) : (
          <div className="invite-card invite-granted">
            <div className="eyebrow">ACCESS GRANTED · 接入完成</div>
            <h2 className="onboarding-title">
              进来吧，<span>{state.profile.name || '研究员'}</span>。
            </h2>
            <p className="onboarding-lead">
              六间实验室的灯都亮着，没有等级门槛，也不考勤。你可以直接进大厅，或者从下面挑一件顺手的先做。
            </p>
            <button type="button" className="btn btn-primary btn-lg btn-block onboarding-enter" onClick={() => leaveTo('/')} data-testid="onboarding-lobby">
              进大厅 <ArrowRight size={18} />
            </button>
            <div className="onboarding-paths">
              <button
                type="button"
                className="path-card"
                onClick={() => {
                  leaveTo('/lab/math?tab=function');
                }}
                data-testid="onboarding-math"
              >
                <span className="path-index">01</span>
                <strong>先画一条曲线</strong>
                <span>进数学实验室，什么都不用改，点一下「记录本次观察」就行。</span>
                <ArrowRight size={16} />
              </button>
              <button
                type="button"
                className="path-card"
                onClick={() => {
                  leaveTo('/story');
                }}
                data-testid="onboarding-story"
              >
                <span className="path-index">02</span>
                <strong>先看一段记录</strong>
                <span>打开主线档案，听 IDEA 和林栖说起那张凌晨两点十七的打印纸。</span>
                <ArrowRight size={16} />
              </button>
            </div>
            <p className="onboarding-note">右上角的「引路」随时能打开。选错了、做错了，都能重来。</p>
          </div>
        )}
      </div>
    </Modal>
  );
}

function AppShell() {
  const { state } = useGame();
  const location = useLocation();
  const navigate = useNavigate();
  const firstPathRef = useRef(true);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    setGateNavigator(navigate);
  }, [navigate]);

  // Every internal link goes through the iris gate: a circular View Transition opens from the
  // clicked point while the living institute canvas swings and warps toward the destination.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const target = e.target as Element | null;
      const anchor = target && typeof target.closest === 'function' ? target.closest('a') : null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== '_self') return;
      if (anchor.hasAttribute('download')) return;
      const href = anchor.getAttribute('href') || '';
      if (!href.startsWith('#/')) return;
      const to = href.slice(1) || '/';
      e.preventDefault();
      e.stopPropagation();
      navigateWithGate(navigate, to, { x: e.clientX, y: e.clientY });
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [navigate]);

  // Route telemetry: CSS scopes the lobby / lab / story looks, and each room change has a
  // deep synthesized whoosh timed with the gate transition.
  useEffect(() => {
    const p = location.pathname;
    const route = p === '/' ? 'lobby' : p.startsWith('/story') ? 'story' : p.startsWith('/lab/') ? 'lab' : 'page';
    document.documentElement.dataset.route = route;
    if (firstPathRef.current) {
      firstPathRef.current = false;
      return;
    }
    if (document.documentElement.dataset.reduceMotion !== 'true') sfx('warp');
  }, [location.pathname]);

  // Resolve and apply theme; follow OS changes in "system" mode.
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const resolved = state.profile.theme === 'system' ? (mq.matches ? 'dark' : 'light') : state.profile.theme;
      document.documentElement.dataset.theme = resolved;
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', resolved === 'dark' ? '#05070b' : '#f3f1ec');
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
      const reduced = state.profile.reduceMotion || mq.matches;
      setReduceMotion(reduced);
      document.documentElement.dataset.reduceMotion = reduced ? 'true' : 'false';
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
      <InstituteField reduceMotion={reduceMotion} />
      <Sidebar />
      <div className="main-col">
        <Topbar />
        <main className="page" id="main-content">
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
        </main>
        {!isAdmin && <MobileNav />}
      </div>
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

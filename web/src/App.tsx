import { useEffect, useState } from 'react';
import { BookOpen, LogIn, LogOut, MessageSquare, Settings2, ShieldCheck } from 'lucide-react';
import type { BudgetStatus, ByokSettings, MeStatus, QuotaStatus } from './lib/types';
import {
  fetchBudget,
  fetchMe,
  loadByokSettings,
  saveByokSettings,
} from './lib/api';
import {
  isFirebaseClientConfigured,
  signInWithGoogle,
  signOutFirebase,
  subscribeFirebaseAuth,
  type AuthUser,
} from './lib/firebase';
import { DogmaticonEmblem } from './components/DogmaticonEmblem';
import { SettingsDrawer } from './components/SettingsDrawer';
import { ChatPlayground } from './components/ChatPlayground';
import { GuideView } from './components/GuideView';
import { AdminView } from './components/AdminView';

type ViewId = 'chat' | 'guide' | 'admin';

function initialViewFromPath(): ViewId {
  const p = window.location.pathname;
  if (p.startsWith('/admin')) return 'admin';
  if (p.startsWith('/docs') || p.startsWith('/guide')) return 'guide';
  return 'chat';
}

export default function App() {
  const [view, setView] = useState<ViewId>(() => initialViewFromPath());
  const [guideAnchor, setGuideAnchor] = useState<string | null>(null);

  const [byok, setByok] = useState<ByokSettings>(() => loadByokSettings());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [budget, setBudget] = useState<BudgetStatus | null>(null);

  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [me, setMe] = useState<MeStatus | null>(null);
  const [quota, setQuota] = useState<QuotaStatus | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [adminSecret, setAdminSecret] = useState<string>(() => {
    try {
      return sessionStorage.getItem('dogmaticon.adminSecret') || '';
    } catch {
      return '';
    }
  });

  const firebaseClientReady = isFirebaseClientConfigured();

  const refreshStatus = async (secret = adminSecret) => {
    const [meRes, budgetRes] = await Promise.allSettled([
      fetchMe(secret),
      fetchBudget(),
    ]);
    if (meRes.status === 'fulfilled') {
      setMe(meRes.value);
      setQuota(meRes.value.quota);
    }
    if (budgetRes.status === 'fulfilled') {
      setBudget(budgetRes.value);
    }
  };

  useEffect(() => {
    let unsub: (() => void) | null = null;
    subscribeFirebaseAuth((u) => {
      setAuthUser(u);
      refreshStatus(adminSecret);
    }).then((fn) => {
      unsub = fn;
    });
    return () => {
      if (unsub) unsub();
    };
  }, []);

  useEffect(() => {
    const onPopState = () => setView(initialViewFromPath());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = (next: ViewId, anchor: string | null = null) => {
    setView(next);
    setGuideAnchor(anchor);
    const path = next === 'guide'
      ? (anchor ? `/docs#${anchor}` : '/docs')
      : next === 'admin'
        ? '/admin'
        : '/';
    try {
      window.history.pushState({}, '', path);
    } catch {
      // Ignore history errors in restricted contexts
    }
    if (next !== 'guide') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      const user = await signInWithGoogle();
      setAuthUser(user);
      await refreshStatus(adminSecret);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed.');
    }
  };

  const handleSignOut = async () => {
    await signOutFirebase();
    setAuthUser(null);
    await refreshStatus(adminSecret);
  };

  const handleSaveAdminSecret = (secret: string) => {
    setAdminSecret(secret);
    try {
      if (secret) sessionStorage.setItem('dogmaticon.adminSecret', secret);
      else sessionStorage.removeItem('dogmaticon.adminSecret');
    } catch {
      // Ignore storage errors
    }
    refreshStatus(secret);
  };

  const handleSaveByok = (next: ByokSettings) => {
    setByok(next);
    saveByokSettings(next);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#faf8f4] text-[#1c1917]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#e7e2d8] bg-[#faf8f4]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => navigate('chat')}
              className="flex items-center gap-2 text-left"
            >
              <DogmaticonEmblem className="h-6 w-6 text-[#1c1917]" />
              <span className="font-editorial text-lg tracking-tight text-[#1c1917]">Dogmaticon</span>
            </button>

            <nav className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => navigate('chat')}
                className={`inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1 text-xs font-medium transition ${
                  view === 'chat'
                    ? 'bg-[#1c1917] text-white'
                    : 'text-[#57534e] hover:bg-[#efeae0] hover:text-[#1c1917]'
                }`}
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Chat
              </button>
              <button
                type="button"
                onClick={() => navigate('guide')}
                className={`inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1 text-xs font-medium transition ${
                  view === 'guide'
                    ? 'bg-[#1c1917] text-white'
                    : 'text-[#57534e] hover:bg-[#efeae0] hover:text-[#1c1917]'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                Guide
              </button>
              {(me?.isAdmin || view === 'admin') && (
                <button
                  type="button"
                  onClick={() => navigate('admin')}
                  className={`inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1 text-xs font-medium transition ${
                    view === 'admin'
                      ? 'bg-[#1c1917] text-white'
                      : 'text-[#57534e] hover:bg-[#efeae0] hover:text-[#1c1917]'
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Admin
                </button>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            {authUser ? (
              <div className="flex items-center gap-2">
                <span className="hidden text-xs text-[#57534e] sm:inline">
                  {authUser.email || authUser.name}
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1 rounded-sm border border-[#e7e2d8] bg-white px-2.5 py-1 text-xs text-[#57534e] hover:border-[#1c1917] hover:text-[#1c1917]"
                  title="Sign out"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Sign out</span>
                </button>
              </div>
            ) : (
              (firebaseClientReady || me?.authEnabled) && (
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="inline-flex items-center gap-1.5 rounded-sm border border-[#d6d0c4] bg-white px-2.5 py-1 text-xs font-medium text-[#1c1917] hover:border-[#1c1917]"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Sign in
                </button>
              )
            )}

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 text-xs text-[#78716c] hover:text-[#1c1917]"
              title="Free runs & optional API key"
            >
              <Settings2 className="h-3.5 w-3.5" />
              <span>{byok.apiKey ? 'BYOK' : 'Settings'}</span>
            </button>
          </div>
        </div>
        {authError && (
          <div className="border-t border-rose-200 bg-rose-50 px-4 py-1.5 text-center text-xs text-rose-900">
            {authError}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex flex-1 flex-col px-4 sm:px-6">
        {view === 'chat' && (
          <ChatPlayground
            byok={byok}
            quota={quota}
            authEnabled={Boolean(me?.authEnabled || firebaseClientReady)}
            isSignedIn={Boolean(authUser)}
            onSignIn={handleSignIn}
            onQuotaUpdate={(q) => setQuota(q)}
            onOpenGuide={(anchor) => navigate('guide', anchor || null)}
          />
        )}
        {view === 'guide' && (
          <GuideView
            anchor={guideAnchor}
            onBackToChat={() => navigate('chat')}
          />
        )}
        {view === 'admin' && (
          <AdminView
            adminSecret={adminSecret}
            onSaveAdminSecret={handleSaveAdminSecret}
            onBackToChat={() => navigate('chat')}
          />
        )}
      </main>

      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        byok={byok}
        onSaveByok={handleSaveByok}
        budget={budget}
      />
    </div>
  );
}

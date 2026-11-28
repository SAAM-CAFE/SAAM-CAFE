import { useState, useEffect } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  ClipboardList,
  UtensilsCrossed,
  BarChart3,
  Clock,
  Star,
  ArrowLeft,
  LogOut,
  ShieldCheck,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { auth, googleAuthProvider } from '../../lib/firebase';
import { apiRequest } from '../../lib/api';
import { OrdersManager } from './OrdersManager';
import { MenuManager } from './MenuManager';
import { DailySalesReport } from './DailySalesReport';
import { HoursSettingsManager } from './HoursSettingsManager';
import { ReviewsManager } from './ReviewsManager';

interface AdminDashboardProps {
  onBackToStore: () => void;
  onStorefrontUpdated: () => void;
}

type AdminTab = 'orders' | 'menu' | 'reports' | 'hours' | 'reviews';

interface AdminProfile {
  admin: {
    id: number;
    email: string;
    displayName: string;
    role: string;
  };
  gatewayStatus: {
    provider: string;
    keysConfigured: boolean;
    webhookSecretConfigured: boolean;
    keyIdPrefix: string | null;
    webhookPath: string;
  };
}

const TABS: { id: AdminTab; label: string; icon: typeof ClipboardList }[] = [
  { id: 'orders', label: 'Orders', icon: ClipboardList },
  { id: 'menu', label: 'Menu & Categories', icon: UtensilsCrossed },
  { id: 'reports', label: 'Daily Sales Report', icon: BarChart3 },
  { id: 'hours', label: 'Hours & Settings', icon: Clock },
  { id: 'reviews', label: 'Reviews', icon: Star },
];

export function AdminDashboard({
  onBackToStore,
  onStorefrontUpdated,
}: AdminDashboardProps) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [verifyingAdmin, setVerifyingAdmin] = useState(false);
  const [adminProfile, setAdminProfile] = useState<AdminProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('orders');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      setAuthError(null);

      if (!user) {
        setAdminProfile(null);
        return;
      }

      setVerifyingAdmin(true);
      try {
        const profile = await apiRequest<AdminProfile>('/api/admin/me', {
          requireAuth: true,
        });
        setAdminProfile(profile);
      } catch (err: any) {
        setAdminProfile(null);
        setAuthError(
          err.message ||
            'This account is not authorized to access the SAAM CAFE Admin Dashboard.'
        );
      } finally {
        setVerifyingAdmin(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err: any) {
      if (err?.code !== 'auth/popup-closed-by-user') {
        setAuthError(err?.message || 'Google Sign-In could not be completed.');
      }
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setAdminProfile(null);
    setAuthError(null);
  };

  // Loading or Unauthenticated / Unauthorized Gate
  if (!authReady || verifyingAdmin || !adminProfile) {
    return (
      <div className="min-h-screen bg-[#160E09] text-[#FAF5EE] flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-md bg-[#1C120C] border border-[#3E2A1E] rounded-2xl p-7 sm:p-8 space-y-6">
          <div className="flex items-center justify-between">
            <span className="font-display text-xl font-semibold text-[#FAF5EE]">
              SAAM CAFE
            </span>
            <button
              type="button"
              onClick={onBackToStore}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D4C0A7] hover:text-[#FAF5EE] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Storefront</span>
            </button>
          </div>

          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#E26A2C]">
              <ShieldCheck className="w-4 h-4" />
              <span>Owner Access Only</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#FAF5EE]">
              Restaurant Admin Dashboard
            </h1>
            <p className="text-sm text-[#D4C0A7] leading-relaxed">
              Sign in with your authorized restaurant owner Google account to manage menu items, live table orders, refunds, daily sales reports, and opening hours.
            </p>
          </div>

          {!authReady || verifyingAdmin ? (
            <div className="py-6 flex items-center justify-center gap-2.5 text-sm text-[#E6D8C6]">
              <Loader2 className="w-4 h-4 animate-spin text-[#E26A2C]" />
              <span>Verifying owner credentials...</span>
            </div>
          ) : (
            <div className="space-y-4">
              {authError && (
                <div
                  role="alert"
                  className="p-4 bg-[#3B1810] border border-[#E26A2C]/50 rounded-xl flex items-start gap-2.5 text-xs text-[#FAF5EE]"
                >
                  <AlertCircle className="w-4 h-4 text-[#E26A2C] shrink-0 mt-0.5" />
                  <span>{authError}</span>
                </div>
              )}

              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="w-full py-3.5 px-5 text-sm font-semibold text-[#FAF5EE] bg-[#D45719] hover:bg-[#B3430D] rounded-lg transition-colors cursor-pointer"
              >
                Sign in with Owner Google Account
              </button>

              {firebaseUser && (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full py-2.5 px-4 text-xs font-medium text-[#D4C0A7] hover:text-[#FAF5EE] bg-[#241710] border border-[#3E2A1E] rounded-lg cursor-pointer"
                >
                  Sign out ({firebaseUser.email}) &amp; switch account
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  const currentTabMeta = TABS.find((t) => t.id === activeTab)!;

  return (
    <div className="min-h-screen bg-[#FAF5EE] text-[#1C120C] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 bg-[#160E09] text-[#FAF5EE] border-r border-[#3E2A1E] shrink-0">
        <div className="px-6 py-5 border-b border-[#2B1C14]">
          <p className="font-display text-xl font-semibold">SAAM CAFE</p>
          <p className="text-xs text-[#D4C0A7] mt-0.5">Owner Management</p>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#D45719] text-[#FAF5EE]'
                    : 'text-[#E6D8C6] hover:bg-[#241710] hover:text-[#FAF5EE]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#2B1C14] space-y-2">
          <div className="px-2 pb-2">
            <p className="text-xs font-semibold text-[#FAF5EE] truncate">
              {adminProfile.admin.displayName}
            </p>
            <p className="text-[11px] text-[#D4C0A7] truncate">
              {adminProfile.admin.email}
            </p>
          </div>
          <button
            type="button"
            onClick={onBackToStore}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#E6D8C6] hover:bg-[#241710] rounded-lg cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>View Customer Site</span>
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#F5B08C] hover:bg-[#241710] rounded-lg cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar (Responsive Mobile + Desktop) */}
        <header className="sticky top-0 z-30 bg-[#1C120C] lg:bg-white text-[#FAF5EE] lg:text-[#1C120C] border-b border-[#3E2A1E] lg:border-[#E6D8C6]">
          <div className="px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[11px] text-[#D4C0A7] lg:text-[#594132]">
                SAAM CAFE / Admin
              </p>
              <h1 className="font-display text-lg sm:text-xl font-semibold truncate">
                {currentTabMeta.label}
              </h1>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onBackToStore}
                className="lg:hidden px-3 py-1.5 text-xs font-semibold text-[#FAF5EE] bg-[#2B1C14] border border-[#3E2A1E] rounded-lg cursor-pointer whitespace-nowrap"
              >
                Storefront
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="lg:hidden p-2 text-[#F5B08C] hover:bg-[#2B1C14] rounded-lg cursor-pointer"
                aria-label="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Mobile Horizontal Navigation Tabs */}
          <div className="lg:hidden flex items-center gap-1.5 overflow-x-auto px-4 pb-3">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#D45719] text-[#FAF5EE]'
                      : 'bg-[#2B1C14] text-[#E6D8C6]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </header>

        {/* Active Admin Module */}
        <main className="flex-1 p-4 sm:p-8 max-w-6xl w-full mx-auto">
          {activeTab === 'orders' && (
            <OrdersManager onDataChanged={onStorefrontUpdated} />
          )}
          {activeTab === 'menu' && (
            <MenuManager onDataChanged={onStorefrontUpdated} />
          )}
          {activeTab === 'reports' && <DailySalesReport />}
          {activeTab === 'hours' && (
            <HoursSettingsManager
              gatewayStatus={adminProfile.gatewayStatus}
              onDataChanged={onStorefrontUpdated}
            />
          )}
          {activeTab === 'reviews' && (
            <ReviewsManager onDataChanged={onStorefrontUpdated} />
          )}
        </main>
      </div>
    </div>
  );
}

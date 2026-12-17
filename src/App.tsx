import { FormEvent, useCallback, useEffect, useState } from "react";
import { createClient, Session, SupabaseClient } from "@supabase/supabase-js";
import {
  ArrowDown, ArrowRight, ArrowUpRight, Check, CircleHelp, Code2,
  CreditCard, ExternalLink, FileKey2, Fingerprint, Headphones, KeyRound, LockKeyhole,
  Menu, MessageCircle, MonitorSmartphone, Play, ShieldCheck, TrendingUp,
  Wallet, X, Zap,
} from "lucide-react";

type Product = { id: string; name: string; slug: string; description: string; strategy_briefing: string; price_zar: number | null; is_active: boolean };
type Platform = { id?: string; name: string; url: string; description: string; display_order?: number; is_published?: boolean };
type Customer = { id: string; user_id: string; customer_reference: string; access_status: string; full_name?: string; email?: string; created_at?: string };
type Payment = { id: string; payment_reference: string; amount_zar: number; status: string; purpose: string; created_at: string; customer_id?: string };
type Licence = {
  id: string; licence_key: string; status: string; platform: "MT4" | "MT5"; expires_at: string | null;
  is_lifetime: boolean; customer_id: string; product_id: string; trading_account_number: string | null;
  product?: { name: string; strategy_briefing?: string };
};
type EaFile = { id: string; file_name: string; file_kind: string; version_id: string; version?: { product_id: string; platform: string } };
type Ticket = { id: string; subject: string; message: string; status: string; created_at: string };
type Activation = { id: string; licence_id: string; platform: string; event: string; created_at: string };
type Signal = { id: string; title: string; body: string; symbol: string | null; published_at: string | null; created_at: string };
type Profile = { id: string; full_name: string; email: string; phone: string | null };
type Row = Record<string, unknown>;

const platforms: Platform[] = [
  { name: "FLOYD'S EA-MERGE", url: "https://floyds-merge-mate.lovable.app", description: "A focused workspace for bringing your EA setup together. Explore the independent EA-MERGE platform.", display_order: 1 },
  { name: "FLOYD'S TRADE BRIDGE", url: "https://floydstradebridge.lovable.app", description: "A dedicated bridge for your trading workflow, built and operated separately from this ecosystem.", display_order: 2 },
  { name: "GOLDEN SNIPER / SIGNAL FORGE", url: "https://floydsignal-forge.lovable.app", description: "Discover Golden Sniper and Signal Forge in their own independent platform.", display_order: 3 },
];

const fallbackProducts: Product[] = [
  { id: "ea-margot", name: "EA Margot", slug: "ea-margot", description: "An algorithmic trading system from the FLOYD'S EA product family.", strategy_briefing: "", price_zar: null, is_active: true },
  { id: "floyd-mentor-ea", name: "FLOYD MENTOR EA", slug: "floyd-mentor-ea", description: "A disciplined trading companion, built for the FLOYD'S EA ecosystem.", strategy_briefing: "", price_zar: null, is_active: true },
  { id: "ea-bumblebee-sniper", name: "EA BUMBLEBEE SNIPER", slug: "ea-bumblebee-sniper", description: "Precision-focused automation designed for selective market opportunities.", strategy_briefing: "", price_zar: null, is_active: true },
  { id: "floyds-liquidity-scalper-ai", name: "FLOYD'S LIQUIDITY SCALPER AI", slug: "floyds-liquidity-scalper-ai", description: "A liquidity-aware scalping system for supported trading platforms.", strategy_briefing: "", price_zar: null, is_active: true },
  { id: "golden-sniper", name: "GOLDEN SNIPER", slug: "golden-sniper", description: "A focused gold-market automation product in the FLOYD'S EA range.", strategy_briefing: "", price_zar: null, is_active: true },
];

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const supabase: SupabaseClient | null = supabaseUrl && supabaseKey
  ? createClient(supabaseUrl, supabaseKey)
  : null;
const supportEmail = (import.meta.env.VITE_SUPPORT_EMAIL as string | undefined)?.trim() || "floydmntengwane@gmail.com";
const whatsappNumber = (import.meta.env.VITE_SUPPORT_WHATSAPP as string | undefined)?.replace(/\D/g, "")
  || (import.meta.env.VITE_PAYMENT_WHATSAPP as string | undefined)?.replace(/\D/g, "")
  || "0780679614";
const paymentNumber = (import.meta.env.VITE_PAYMENT_WHATSAPP as string | undefined)?.replace(/\D/g, "") || "0780679614";
const toInternationalWhatsapp = (value: string) => value.startsWith("0") ? `27${value.slice(1)}` : value;
const promoVideo = import.meta.env.VITE_PROMO_VIDEO_URL as string | undefined;
const formatZar = (value: number) => new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR", maximumFractionDigits: 0 }).format(value);

function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [registerMode, setRegisterMode] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [dashboard, setDashboard] = useState(false);
  const [toast, setToast] = useState("");
  const [platformData, setPlatformData] = useState(platforms);
  const [products, setProducts] = useState<Product[]>(fallbackProducts);
  const [signals, setSignals] = useState<Signal[]>([]);

  const notify = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 5000);
  }, []);

  const loadCatalog = useCallback(async () => {
    if (!supabase) return;
    const [linkResult, productResult, signalResult] = await Promise.all([
      supabase.from("platform_links").select("id,name,url,description,display_order").eq("is_published", true).order("display_order"),
      supabase.from("ea_products").select("id,name,slug,description,price_zar,is_active").eq("is_active", true).order("name"),
      supabase.from("signals").select("*").not("published_at", "is", null).lte("published_at", new Date().toISOString()).order("published_at", { ascending: false }).limit(8),
    ]);
    const resourceErrors = [
      ["platform links", linkResult.error],
      ["EA products", productResult.error],
      ["signals", signalResult.error],
    ].filter(([, error]) => Boolean(error)) as [string, { message: string }][];
    if (resourceErrors.length) {
      notify(`Unable to load live ${resourceErrors.map(([name]) => name).join(", ")}: ${resourceErrors.map(([, error]) => error.message).join("; ")}`);
    }
    if (linkResult.data) setPlatformData(linkResult.data as Platform[]);
    if (productResult.data) setProducts(productResult.data as Product[]);
    if (signalResult.data) setSignals(signalResult.data as Signal[]);
  }, [notify]);

  const loadRole = useCallback(async (userId: string) => {
    if (!supabase) return;
    const { data } = await supabase.from("user_roles").select("role").eq("user_id", userId).eq("role", "master_admin").maybeSingle();
    setIsAdmin(Boolean(data));
  }, []);

  useEffect(() => {
    void loadCatalog();
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setDashboard(Boolean(data.session));
      if (data.session?.user.id) void loadRole(data.session.user.id);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setDashboard(Boolean(nextSession));
      if (nextSession?.user.id) void loadRole(nextSession.user.id);
      else setIsAdmin(false);
    });
    return () => listener.subscription.unsubscribe();
  }, [loadCatalog, loadRole]);

  useEffect(() => {
    document.body.classList.toggle("modal-open", authOpen);
    return () => document.body.classList.remove("modal-open");
  }, [authOpen]);

  const openAuth = (register = false) => {
    setRegisterMode(register);
    setAuthOpen(true);
    setMobileMenu(false);
  };

  const signOut = async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) notify(error.message);
    else { setDashboard(false); notify("You have been signed out."); }
  };

  const navTo = (id: string) => {
    setDashboard(false);
    setMobileMenu(false);
    window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" }), 20);
  };

  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="brand" href="#" onClick={(event) => { event.preventDefault(); setDashboard(false); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
          <span className="brand-mark"><span>F</span></span>
          <span className="brand-name">FLOYD'S <b>EA</b><small>TRADING ECOSYSTEM</small></span>
        </a>
        <button className="menu-toggle" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Toggle navigation">{mobileMenu ? <X /> : <Menu />}</button>
        <nav className={mobileMenu ? "main-nav open" : "main-nav"}>
          {[
            ["Home", "home"], ["Our Platforms", "platforms"], ["Signals", "signals"], ["Pricing", "pricing"],
            ["About Us", "about"], ["Support", "support"], ["Contact", "contact"],
          ].map(([label, id]) => <button key={id} onClick={() => navTo(id)}>{label}</button>)}
          {session
            ? <button className="nav-cta" onClick={() => { setDashboard(true); setMobileMenu(false); window.scrollTo(0, 0); }}>Client Dashboard <ArrowRight size={15} /></button>
            : <button className="nav-cta" onClick={() => openAuth(false)}>Client Login <ArrowRight size={15} /></button>}
        </nav>
      </header>

      {dashboard && session
        ? <Dashboard session={session} isAdmin={isAdmin} signals={signals} notify={notify} signOut={signOut}
          onBack={() => setDashboard(false)} onRefresh={loadCatalog} />
        : <main>
          <section className="hero section-wrap" id="home">
            <div className="hero-copy">
              <div className="eyebrow"><span className="live-dot" /> THE FLOYD'S EA ECOSYSTEM</div>
              <h1>FLOYD'S EA<br /><span>TRADING ECOSYSTEM</span></h1>
              <p className="hero-lead">One Brand. Three Powerful Platforms.<br />Smarter Tools. Bigger Opportunities.</p>
              <p className="hero-description">A central home for trading technology, expert advisors, and the independent platforms built around them.</p>
              <div className="hero-actions">
                <button className="button button-primary" onClick={() => navTo("platforms")}>Explore platforms <ArrowUpRight size={17} /></button>
                <button className="button button-quiet" onClick={() => session ? setDashboard(true) : openAuth(true)}><LockKeyhole size={15} /> Create your account</button>
              </div>
              <div className="hero-proof"><ShieldCheck size={17} /><span>Secure customer access</span><i /> <span>Independent platforms</span></div>
            </div>
            <div className="hero-art" aria-label="Abstract FLOYD'S EA trading technology artwork">
              <div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" />
              <div className="art-grid" />
              <div className="art-crosshair"><span /><span /></div>
              <div className="art-candle candle-a"><i /><b /></div><div className="art-candle candle-b"><i /><b /></div>
              <div className="art-candle candle-c"><i /><b /></div><div className="art-candle candle-d"><i /><b /></div>
              <div className="art-candle candle-e"><i /><b /></div>
              <div className="art-line" />
              <div className="art-tag"><span className="live-dot" /> MARKET SYSTEMS <b>ONLINE</b></div>
              <div className="art-stat"><span>FLOYD'S EA</span><strong>ONE ECOSYSTEM</strong><small>Independent by design</small></div>
              <div className="art-floating"><TrendingUp size={18} /><span>BUILT FOR THE<br />NEXT MOVE</span></div>
              <div className="art-code">FEA<span>_</span>7287</div>
            </div>
            <div className="hero-scroll"><span /> SCROLL TO EXPLORE</div>
          </section>

          <section className="ticker" aria-label="Ecosystem features">
            <div><span>◆</span> SMARTER TOOLS</div><div><span>◆</span> MT4 &amp; MT5 LICENSING</div>
            <div><span>◆</span> CUSTOMER-FIRST ACCESS</div><div><span>◆</span> INDEPENDENT PLATFORMS</div>
          </section>

          <section className="section-wrap platform-section" id="platforms">
            <div className="section-heading">
              <div><div className="eyebrow">01 / OUR PLATFORMS</div><h2>Three platforms.<br /><span>One bigger picture.</span></h2></div>
              <p>Each platform is independently operated, with its own tools and trading operations. Choose the destination that fits your workflow.</p>
            </div>
            <div className="platform-grid">
              {platformData.map((platform, index) => <PlatformCard key={platform.id ?? platform.url} platform={platform} index={index} />)}
            </div>
            <div className="independent-note"><Fingerprint size={19} /><span><b>Independent by design.</b> These platforms keep their own databases and trading operations. This central site connects you to them; it does not merge them.</span></div>
          </section>

          <section className="video-section section-wrap">
            <div className="video-frame">
              {promoVideo
                ? <video controls playsInline preload="metadata" src={promoVideo}>Your browser does not support video playback.</video>
                : <div className="video-placeholder">
                  <div className="video-play"><Play size={22} fill="currentColor" /></div>
                  <div className="eyebrow">FLOYD'S EA / INTRODUCTION</div>
                  <span className="video-title">A smarter way to explore<br />your trading tools.</span>
                  <span className="video-foot">FLOYD'S EA · ECOSYSTEM PREVIEW</span>
                </div>}
            </div>
            <div className="video-copy"><div className="eyebrow">BUILT AROUND YOUR NEXT MOVE</div><h2>Technology that works <span>with your ambition.</span></h2><p>Meet the products and platforms in the FLOYD'S EA ecosystem. Browse independently, then manage your eligible access from one secure customer account.</p><button className="text-link" onClick={() => navTo("about")}>Get to know us <ArrowRight size={16} /></button></div>
          </section>

          <section className="section-wrap signal-section" id="signals">
            <div className="section-heading"><div><div className="eyebrow">LIVE FROM FLOYD'S EA</div><h2>Published market<br /><span>signals.</span></h2></div><p>Administrator-published information from the ecosystem. Signals are informational only and do not represent executed trades or guaranteed results.</p></div>
            <SignalFeed signals={signals} />
          </section>

          <section className="pricing-section section-wrap" id="pricing">
            <div className="section-heading">
              <div><div className="eyebrow">02 / TRANSPARENT ACCESS</div><h2>Simple to start.<br /><span>Clear on cost.</span></h2></div>
              <p>No recurring platform access charge. EA products are separate and only offered at the price set by the master administrator.</p>
            </div>
            <div className="price-layout">
              <article className="access-card">
                <div className="access-top"><span className="price-icon"><Wallet size={19} /></span><span className="price-label">PLATFORM ACCESS</span><span className="once-pill">ONCE-OFF</span></div>
                <h3>FLOYD'S EA<br />ecosystem access</h3>
                <div className="price-amount"><small>R</small>250<span>once-off</span></div>
                <p>One payment for customer access. There is no recurring platform access charge.</p>
                <ul><li><Check /> Secure customer account</li><li><Check /> Payment status and customer reference</li><li><Check /> View your assigned EA licences</li><li><Check /> Authorized compiled-file downloads</li></ul>
                <button className="button button-primary full-button" onClick={() => session ? setDashboard(true) : openAuth(true)}>Get started <ArrowRight size={16} /></button>
                <small className="price-disclaimer">EA product prices are separate. Access does not promise profits or trading results.</small>
              </article>
              <div className="ea-price-list">
                <div className="ea-list-heading"><span className="price-icon"><Code2 size={18} /></span><div><b>EA PRODUCTS</b><small>Separate products · admin-controlled pricing</small></div></div>
                {products.map((product) => <div className="ea-price-row" key={product.id}><span>{product.name}</span><b>{product.price_zar === null ? "Contact support" : formatZar(product.price_zar)}</b><ArrowUpRight size={15} /></div>)}
                {!products.length && <div className="catalog-note">Product prices and availability will appear here when the secure catalogue is connected.</div>}
                <div className="ea-list-foot"><ShieldCheck size={17} /><span>EA product pricing is set by the master administrator and may differ by product.</span></div>
              </div>
            </div>
          </section>

          <section className="about-section section-wrap" id="about">
            <div className="about-symbol"><div className="symbol-ring"><span>F</span></div><div className="symbol-scan" /></div>
            <div className="about-copy"><div className="eyebrow">03 / ABOUT FLOYD'S EA</div><h2>Designed for traders.<br /><span>Grounded in control.</span></h2><p>FLOYD'S EA brings trading products, platform access, and customer support into a single ecosystem. Clear product ownership, permission-based access, and explicit licensing are at the center of how the portal is designed.</p><div className="about-points"><span><Zap /> Built for focused workflows</span><span><ShieldCheck /> Access you can verify</span><span><MonitorSmartphone /> Designed mobile-first</span></div><button className="button button-outline" onClick={() => openAuth(true)}>Join the ecosystem <ArrowRight size={15} /></button></div>
          </section>

          <section className="steps-section section-wrap">
            <div className="section-heading"><div><div className="eyebrow">04 / HOW IT WORKS</div><h2>Your access,<br /><span>step by step.</span></h2></div><p>Get set up through a simple, transparent customer journey. Licences are assigned by the administrator, never self-issued.</p></div>
            <div className="steps-grid">
              {[["01", "Create an account", "Register securely and receive your unique customer reference."], ["02", "Request your QR code", "Ask for your payment QR code on WhatsApp and complete the R250 once-off payment."], ["03", "Get your EA assigned", "The master administrator assigns products and licences to your account."], ["04", "Activate & download", "Request activation and download only the compiled files authorized to you."]].map(([number, title, copy]) =>
                <article className="step-card" key={number}><span className="step-number">{number}</span><ArrowUpRight className="step-arrow" size={18} /><h3>{title}</h3><p>{copy}</p></article>)}
            </div>
          </section>

          <section className="support-section section-wrap" id="support">
            <div className="support-orb"><Headphones size={33} /><span /></div>
            <div><div className="eyebrow">05 / HERE WHEN YOU NEED US</div><h2>Need a hand?<br /><span>We're here to help.</span></h2><p>Get in touch about your account, platform access, or an assigned EA. Please never send your password or full licence key in a public message.</p></div>
            <div className="support-actions">
              {whatsappNumber ? <a className="button button-primary" href={`https://wa.me/${toInternationalWhatsapp(whatsappNumber)}`} target="_blank" rel="noreferrer"><MessageCircle size={16} /> WhatsApp support</a> : <span className="support-config"><MessageCircle size={16} /> WhatsApp contact to be configured</span>}
              {supportEmail ? <a className="button button-outline" href={`mailto:${supportEmail}`}><CircleHelp size={16} /> Email support</a> : <span className="support-config"><CircleHelp size={16} /> Support email to be configured</span>}
              <button className="text-link" onClick={() => session ? setDashboard(true) : openAuth(false)}>Open a customer support ticket <ArrowRight size={15} /></button>
            </div>
          </section>

          <section className="contact-strip section-wrap" id="contact"><div><div className="eyebrow">FLOYD'S EA / CONTACT</div><h2>Trade smarter.<br /><span>Grow bigger.</span></h2></div><button className="button button-primary" onClick={() => openAuth(true)}>Create a customer account <ArrowRight size={15} /></button><div className="contact-id"><span>MENTOR ID</span><b>7287</b></div></section>
        </main>}

      <footer className="site-footer">
        <a className="brand" href="#" onClick={(event) => { event.preventDefault(); setDashboard(false); window.scrollTo({ top: 0, behavior: "smooth" }); }}><span className="brand-mark"><span>F</span></span><span className="brand-name">FLOYD'S <b>EA</b><small>TRADE SMARTER. GROW BIGGER.</small></span></a>
        <div className="footer-links"><button onClick={() => navTo("platforms")}>Platforms</button><button onClick={() => navTo("signals")}>Signals</button><button onClick={() => navTo("pricing")}>Pricing</button><button onClick={() => navTo("support")}>Support</button>{session ? <button onClick={() => setDashboard(true)}>Dashboard</button> : <button onClick={() => openAuth(false)}>Client login</button>}</div>
        <div className="footer-meta"><span>© {new Date().getFullYear()} FLOYD'S EA</span><span>Trading involves risk. Past performance is not indicative of future results.</span></div>
      </footer>
      {authOpen && <AuthModal register={registerMode} onClose={() => setAuthOpen(false)} notify={notify} onSwitch={() => setRegisterMode(!registerMode)} />}
      {toast && <div className="toast" role="status">{toast}</div>}
      {!supabase && <div className="config-banner"><LockKeyhole size={15} /> Supabase is not configured. Public information is available; account actions require a connected Supabase project.</div>}
    </div>
  );
}

function PlatformCard({ platform, index }: { platform: Platform; index: number }) {
  const colors = ["green", "red", "gold"];
  return <article className={`platform-card platform-${colors[index % colors.length]}`}>
    <div className="platform-visual">
      <div className="visual-top"><span className="visual-logo">{index === 0 ? "M" : index === 1 ? "B" : "S"}</span><span>FLOYD'S EA / 0{index + 1}</span><ArrowUpRight size={16} /></div>
      <div className="visual-orbit" /><div className="visual-chart"><i /><i /><i /><i /><i /><i /><i /><i /><i /></div>
      <div className="visual-lockup"><small>INDEPENDENT PLATFORM</small><strong>{platform.name.replace("FLOYD'S ", "").split(" / ")[0]}</strong><span>SMARTER TOOLS. BIGGER OPPORTUNITIES.</span></div>
      <span className="visual-index">0{index + 1}</span>
    </div>
    <div className="platform-body"><div className="platform-title">{platform.name}<span><i /> LIVE PLATFORM</span></div><p>{platform.description}</p><a href={platform.url} target="_blank" rel="noreferrer" className="platform-link">Visit platform <ExternalLink size={15} /></a></div>
  </article>;
}

function AuthModal({ register, onClose, onSwitch, notify }: { register: boolean; onClose: () => void; onSwitch: () => void; notify: (message: string) => void }) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase) return notify("Connect Supabase before using customer accounts.");
    setPending(true);
    const result = register
      ? await supabase.auth.signUp({ email, password, options: { data: { full_name: fullName.trim() } } })
      : await supabase.auth.signInWithPassword({ email, password });
    setPending(false);
    if (result.error) return notify(result.error.message);
    if (register && !result.data.session) {
      notify("Account registered. Check your email to confirm the account, then sign in.");
      onClose();
    } else {
      notify(register ? "Your FLOYD'S EA account is ready." : "Welcome back.");
      onClose();
    }
  };

  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
      <button className="modal-close" onClick={onClose} aria-label="Close"><X size={20} /></button>
      <div className="brand-mark modal-brand"><span>F</span></div>
      <div className="eyebrow">{register ? "YOUR NEXT MOVE STARTS HERE" : "WELCOME BACK"}</div>
      <h2 id="auth-title">{register ? "Create your account." : "Sign in to your account."}</h2>
      <p>{register ? "Your account is the secure home for your FLOYD'S EA access." : "Manage your customer access and assigned products."}</p>
      <form onSubmit={submit} className="form-stack">
        {register && <label>Full name<input required autoComplete="name" value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Your name" /></label>}
        <label>Email address<input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com" /></label>
        <label>Password<input required type="password" minLength={8} autoComplete={register ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" /></label>
        <button className="button button-primary full-button" disabled={pending || !supabase}>{pending ? "Please wait…" : register ? "Create customer account" : "Sign in"} <ArrowRight size={16} /></button>
      </form>
      <div className="auth-switch">{register ? "Already have an account?" : "New to FLOYD'S EA?"} <button onClick={onSwitch}>{register ? "Sign in" : "Create account"}</button></div>
      <small className="auth-security"><ShieldCheck size={14} /> Your account permissions are enforced server-side.</small>
    </div>
  </div>;
}

function Dashboard({ session, isAdmin, signals, notify, signOut, onBack, onRefresh }: {
  session: Session; isAdmin: boolean; signals: Signal[]; notify: (message: string) => void;
  signOut: () => void; onBack: () => void; onRefresh: () => Promise<void>;
}) {
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [licences, setLicences] = useState<Licence[]>([]);
  const [activationHistory, setActivationHistory] = useState<Activation[]>([]);
  const [files, setFiles] = useState<EaFile[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [adminCustomers, setAdminCustomers] = useState<Customer[]>([]);
  const [adminPayments, setAdminPayments] = useState<Payment[]>([]);
  const [adminLicences, setAdminLicences] = useState<Licence[]>([]);
  const [adminProducts, setAdminProducts] = useState<Product[]>([]);
  const [adminLinks, setAdminLinks] = useState<Platform[]>([]);
  const [adminTickets, setAdminTickets] = useState<(Ticket & { customer_id: string; admin_reply: string | null })[]>([]);
  const [adminSignals, setAdminSignals] = useState<Signal[]>([]);
  const [auditLogs, setAuditLogs] = useState<Row[]>([]);
  const [adminView, setAdminView] = useState("overview");
  const [refreshing, setRefreshing] = useState(false);
  const [requestingPayment, setRequestingPayment] = useState(false);
  const [ticketSubject, setTicketSubject] = useState("");
  const [ticketMessage, setTicketMessage] = useState("");
  const [newSignal, setNewSignal] = useState({ title: "", symbol: "", body: "", publish: true });
  const [activation, setActivation] = useState<{ id: string; platform: string; account: string } | null>(null);
  const [newProduct, setNewProduct] = useState({ name: "", slug: "", description: "", strategy_briefing: "", price: "" });
  const [uploadProductId, setUploadProductId] = useState("");
  const [uploadPlatform, setUploadPlatform] = useState("MT5");
  const [uploadVersionName, setUploadVersionName] = useState("");
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [compiledFile, setCompiledFile] = useState<File | null>(null);
  const [createLicence, setCreateLicence] = useState({ customerId: "", productId: "", platform: "MT5", account: "", lifetime: true, expiresAt: "" });
  const [profileDraft, setProfileDraft] = useState({ fullName: "", phone: "" });

  const customerView = !isAdmin || adminView === "customer";
  const loadCustomer = useCallback(async () => {
    if (!supabase) return;
    const [{ data: customerRow, error }, { data: profileRow, error: profileError }] = await Promise.all([
      supabase.from("customers").select("*").eq("user_id", session.user.id).single(),
      supabase.from("profiles").select("id,full_name,email,phone").eq("id", session.user.id).single(),
    ]);
    if (error || profileError) { notify("Unable to load your account: " + (error?.message ?? profileError?.message)); return; }
    setCustomer(customerRow as Customer);
    setProfile(profileRow as Profile);
    setProfileDraft({ fullName: profileRow.full_name, phone: profileRow.phone ?? "" });
    const [
      { data: paymentRows, error: paymentError },
      { data: licenceRows, error: licenceError },
      { data: ticketRows, error: ticketError },
    ] = await Promise.all([
      supabase.from("payments").select("*").eq("customer_id", customerRow.id).order("created_at", { ascending: false }),
      supabase.from("licences").select("*, product:ea_products(name,strategy_briefing)").eq("customer_id", customerRow.id).order("created_at", { ascending: false }),
      supabase.from("support_tickets").select("*").eq("customer_id", customerRow.id).order("created_at", { ascending: false }),
    ]);
    const accountError = paymentError ?? licenceError ?? ticketError;
    if (accountError) { notify("Unable to load all account data: " + accountError.message); return; }
    setPayments((paymentRows ?? []) as Payment[]);
    const customerLicences = (licenceRows ?? []) as Licence[];
    setLicences(customerLicences);
    if (customerLicences.length) {
      const { data: historyRows, error: historyError } = await supabase.from("licence_activations").select("id,licence_id,platform,event,created_at")
        .in("licence_id", customerLicences.map((licence) => licence.id)).order("created_at", { ascending: false });
      if (historyError) { notify("Unable to load licence activation history: " + historyError.message); return; }
      setActivationHistory((historyRows ?? []) as Activation[]);
    } else {
      setActivationHistory([]);
    }
    setTickets((ticketRows ?? []) as Ticket[]);
    const { data: fileRows, error: fileError } = await supabase.from("ea_files")
      .select("id,file_name,file_kind,version_id,version:ea_versions!inner(product_id,platform)").eq("file_kind", "compiled");
    if (fileError) { notify("Unable to load your authorized EA files: " + fileError.message); return; }
    setFiles((fileRows ?? []) as unknown as EaFile[]);
  }, [notify, session.user.id]);

  const loadAdmin = useCallback(async () => {
    if (!supabase) return;
    const [
      { data: customers, error: customersError }, { data: paymentRows, error: paymentsError },
      { data: licenceRows, error: licencesError }, { data: productRows, error: productsError },
      { data: logs, error: logsError }, { data: linkRows, error: linksError }, { data: ticketRows, error: ticketsError },
      { data: signalRows, error: signalsError },
    ] = await Promise.all([
      supabase.from("customers").select("*").order("created_at", { ascending: false }),
      supabase.from("payments").select("*").order("created_at", { ascending: false }),
      supabase.from("licences").select("*, product:ea_products(name)").order("created_at", { ascending: false }),
      supabase.from("ea_products").select("*").order("name"),
      supabase.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(15),
      supabase.from("platform_links").select("*").order("display_order"),
      supabase.from("support_tickets").select("*").order("created_at", { ascending: false }),
      supabase.from("signals").select("*").order("created_at", { ascending: false }),
    ]);
    const adminError = customersError ?? paymentsError ?? licencesError ?? productsError ?? logsError ?? linksError ?? ticketsError ?? signalsError;
    if (adminError) { notify("Unable to load admin records: " + adminError.message); return; }
    const ids = (customers ?? []).map((row) => row.user_id);
    const { data: profiles, error: profilesError } = ids.length ? await supabase.from("profiles").select("id,full_name,email").in("id", ids) : { data: [], error: null };
    if (profilesError) { notify("Unable to load customer profiles: " + profilesError.message); return; }
    const profileById = new Map((profiles ?? []).map((profile) => [profile.id, profile]));
    setAdminCustomers((customers ?? []).map((row) => ({ ...row, ...profileById.get(row.user_id) })) as Customer[]);
    setAdminPayments((paymentRows ?? []) as Payment[]);
    setAdminLicences((licenceRows ?? []) as Licence[]);
    setAdminProducts((productRows ?? []) as Product[]);
    setAuditLogs((logs ?? []) as Row[]);
    setAdminLinks((linkRows ?? []) as Platform[]);
    setAdminTickets((ticketRows ?? []) as (Ticket & { customer_id: string; admin_reply: string | null })[]);
    setAdminSignals((signalRows ?? []) as Signal[]);
  }, []);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await loadCustomer();
    if (isAdmin) await loadAdmin();
    setRefreshing(false);
  }, [isAdmin, loadAdmin, loadCustomer]);

  useEffect(() => { void refresh(); }, [refresh]);

  const invoke = async (name: string, body: Row) => {
    if (!supabase) throw new Error("Supabase is not configured");
    const { data, error } = await supabase.functions.invoke(name, { body });
    if (error) throw error;
    return data as Row;
  };

  const requestPaymentQr = async () => {
    if (!supabase) return notify("Supabase is not configured.");
    setRequestingPayment(true);
    const { data, error } = await supabase.functions.invoke("request-payment-qr", { body: {} });
    setRequestingPayment(false);
    if (error) return notify("Unable to request a payment QR code: " + error.message);
    if (!data) return notify("Payment request was not returned by the server.");
    const payment = data as { paymentReference: string; customerReference: string };
    const message = `Hi, I would like to pay the FLOYD'S EA platform access fee of R250 once-off. Please send me the payment QR code. Customer reference: ${payment.customerReference}. Payment reference: ${payment.paymentReference}.`;
    window.location.assign(`https://wa.me/${toInternationalWhatsapp(paymentNumber)}?text=${encodeURIComponent(message)}`);
  };

  const requestActivation = async (event: FormEvent) => {
    event.preventDefault();
    if (!activation) return;
    try {
      await invoke("request-activation", { licenceId: activation.id, platform: activation.platform, tradingAccountNumber: activation.account });
      notify("Activation request submitted. Your licence remains pending administrator activation.");
      setActivation(null); await refresh();
    } catch (error) { notify(error instanceof Error ? error.message : "Unable to submit activation request."); }
  };

  const requestDownload = async (licence: Licence) => {
    const file = files.find((candidate) => candidate.file_kind === "compiled" && candidate.version?.product_id === licence.product_id && candidate.version.platform === licence.platform);
    if (!file) return notify(`No compiled ${licence.platform} file is available for ${licence.product?.name ?? "this EA"}.`);
    try {
      const result = await invoke("download-ea-file", { licenceId: licence.id, fileId: file.id }) as { url: string };
      window.location.assign(result.url);
    } catch (error) { notify(error instanceof Error ? error.message : "Download could not be authorized."); }
  };

  const createTicket = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase || !customer || !ticketSubject.trim() || !ticketMessage.trim()) return;
    const { error } = await supabase.from("support_tickets").insert({ customer_id: customer.id, subject: ticketSubject.trim(), message: ticketMessage.trim() });
    if (error) return notify("Unable to create support ticket: " + error.message);
    setTicketSubject(""); setTicketMessage(""); notify("Support ticket submitted.");
    await refresh();
  };

  const saveProfile = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase) return;
    const { data, error } = await supabase.from("profiles").update({
      full_name: profileDraft.fullName.trim(),
      phone: profileDraft.phone.trim() || null,
    }).eq("id", session.user.id).select("id,full_name,email,phone").single();
    if (error || !data) return notify("Unable to save profile: " + (error?.message ?? "No profile returned."));
    setProfile(data as Profile);
    notify("Profile updated.");
  };

  const saveSignal = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase || !newSignal.title.trim() || !newSignal.body.trim()) return;
    const { error } = await supabase.from("signals").insert({
      title: newSignal.title.trim(),
      symbol: newSignal.symbol.trim() || null,
      body: newSignal.body.trim(),
      published_at: newSignal.publish ? new Date().toISOString() : null,
      created_by: session.user.id,
    });
    if (error) return notify("Unable to create signal: " + error.message);
    setNewSignal({ title: "", symbol: "", body: "", publish: true });
    notify("Signal saved."); await refresh(); await onRefresh();
  };

  const updateSignal = async (signalId: string, patch: Partial<Signal>) => {
    if (!supabase) return;
    const { error } = await supabase.from("signals").update(patch).eq("id", signalId);
    if (error) return notify("Unable to update signal: " + error.message);
    notify("Signal updated."); await refresh(); await onRefresh();
  };

  const verifyPayment = async (paymentId: string) => {
    try {
      await invoke("admin-verify-payment", { paymentId });
      notify("Payment verified and customer access updated.");
      await refresh();
    } catch (error) { notify(error instanceof Error ? error.message : "Unable to verify payment."); }
  };

  const createLicenceForCustomer = async (event: FormEvent) => {
    event.preventDefault();
    try {
      const response = await invoke("admin-create-licence", {
        customerId: createLicence.customerId, productId: createLicence.productId,
        platform: createLicence.platform, tradingAccountNumber: createLicence.account,
        isLifetime: createLicence.lifetime, expiresAt: createLicence.lifetime ? null : createLicence.expiresAt,
      }) as { licence_key: string };
      notify(`Licence generated: ${response.licence_key}`);
      setCreateLicence({ customerId: "", productId: "", platform: "MT5", account: "", lifetime: true, expiresAt: "" });
      await refresh();
    } catch (error) { notify(error instanceof Error ? error.message : "Unable to create licence."); }
  };

  const setLicenceStatus = async (licenceId: string, status: string) => {
    if (!supabase) return;
    const { error } = await supabase.from("licences").update({ status }).eq("id", licenceId);
    if (error) return notify("Unable to update licence: " + error.message);
    notify(`Licence ${status}.`); await refresh();
  };

  const setCustomerStatus = async (customerId: string, accessStatus: string) => {
    if (!supabase) return;
    const { error } = await supabase.from("customers").update({ access_status: accessStatus }).eq("id", customerId);
    if (error) return notify("Unable to update customer access: " + error.message);
    notify(`Customer access ${accessStatus}.`); await refresh();
  };

  const updateTicket = async (ticketId: string, patch: { status?: string; admin_reply?: string }) => {
    if (!supabase) return;
    const { error } = await supabase.from("support_tickets").update(patch).eq("id", ticketId);
    if (error) return notify("Unable to update support ticket: " + error.message);
    notify("Support ticket updated."); await refresh();
  };

  const saveProduct = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase || !newProduct.name.trim()) return;
    const slug = newProduct.slug.trim() || newProduct.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const { error } = await supabase.from("ea_products").insert({
      name: newProduct.name.trim(), slug, description: newProduct.description.trim(),
      price_zar: newProduct.price ? Number(newProduct.price) : null,
      strategy_briefing: newProduct.strategy_briefing,
    });
    if (error) return notify("Unable to create product: " + error.message);
    setNewProduct({ name: "", slug: "", description: "", strategy_briefing: "", price: "" });
    notify("EA product created."); await refresh(); await onRefresh();
  };

  const updateProduct = async (productId: string, patch: Partial<Product>) => {
    if (!supabase) return;
    const { error } = await supabase.from("ea_products").update(patch).eq("id", productId);
    if (error) return notify("Unable to update EA product: " + error.message);
    notify("EA product updated."); await refresh(); await onRefresh();
  };

  const uploadVersion = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase || !uploadProductId || !uploadVersionName.trim() || (!sourceFile && !compiledFile)) return notify("Choose a product, version, and at least one file.");
    const { data: version, error: versionError } = await supabase.from("ea_versions").insert({
      product_id: uploadProductId, version: uploadVersionName.trim(), platform: uploadPlatform, is_current: false,
    }).select("id").single();
    if (versionError || !version) return notify("Unable to create EA version: " + (versionError?.message ?? "No version returned."));
    for (const [file, kind] of [[sourceFile, "source"], [compiledFile, "compiled"]] as const) {
      if (!file) continue;
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path = `${version.id}/${crypto.randomUUID()}-${safeName}`;
      const { error: uploadError } = await supabase.storage.from("ea-files").upload(path, file, { upsert: false });
      if (uploadError) return notify(`Version created, but ${kind} upload failed: ${uploadError.message}`);
      const { error: recordError } = await supabase.from("ea_files").insert({
        version_id: version.id, storage_path: path, file_name: file.name, file_kind: kind,
      });
      if (recordError) return notify(`${kind} uploaded, but file metadata could not be saved: ${recordError.message}`);
    }
    const { error: publishError } = await supabase.rpc("set_current_ea_version", { p_version_id: version.id });
    if (publishError) return notify(`Files uploaded, but the new version could not be made current: ${publishError.message}`);
    setUploadVersionName(""); setSourceFile(null); setCompiledFile(null);
    notify("EA version and files uploaded."); await refresh();
  };

  const adminNavigation = [
    ["overview", "Overview"], ["customers", "Customers"], ["payments", "Payments"], ["support", "Support tickets"], ["signals", "Signals"],
    ["products", "EA products"], ["licences", "Licences"], ["files", "Versions & files"],
    ["platform-links", "Platform links"], ["activity", "Activity log"],
  ];

  return <main className="dashboard section-wrap">
    <div className="dash-top">
      <button className="dash-back" onClick={onBack}>← Back to FLOYD'S EA</button>
      <div className="dash-user"><span>{session.user.email}</span><span className={`role-chip ${isAdmin && adminView !== "customer" ? "admin-chip" : ""}`}>{isAdmin && adminView !== "customer" ? "MASTER ADMIN" : "CUSTOMER"}</span><button onClick={signOut}>Sign out</button></div>
    </div>
    {isAdmin && <div className="admin-banner"><ShieldCheck size={18} /><span><b>Master administrator workspace</b><small>Authorized management access is enforced by Supabase RLS and server-side functions.</small></span><button onClick={() => setAdminView(customerView ? "overview" : "customer")}>{customerView ? "Open admin workspace" : "My customer view"} <ArrowRight size={14} /></button></div>}
    {isAdmin && !customerView && <div className="admin-layout">
      <aside className="admin-sidebar"><div className="admin-owner"><span className="brand-mark"><span>F</span></span><b>FLOYD'S EA<small>MASTER CONTROL · 7287</small></b></div>
        {adminNavigation.map(([id, label]) => <button className={adminView === id ? "active" : ""} key={id} onClick={() => setAdminView(id)}>{label}<ArrowRight size={14} /></button>)}
      </aside>
      <section className="admin-main">
        <div className="dash-heading"><div><div className="eyebrow">SECURE ADMINISTRATION / {adminView.toUpperCase()}</div><h1>{adminView === "overview" ? "Control room." : adminView === "files" ? "Versions & files." : `${adminView[0].toUpperCase()}${adminView.slice(1)}.`}</h1></div><button className="refresh-button" onClick={() => void refresh()} disabled={refreshing}>{refreshing ? "Refreshing…" : "Refresh data"} <ArrowDown size={14} /></button></div>
        {adminView === "overview" && <>
          <div className="admin-stats">
            <Metric icon={<Fingerprint />} label="Registered customers" value={adminCustomers.length} />
            <Metric icon={<CreditCard />} label="Verified revenue" value={formatZar(adminPayments.filter((payment) => payment.status === "paid").reduce((sum, payment) => sum + Number(payment.amount_zar), 0))} />
            <Metric icon={<FileKey2 />} label="Active licences" value={adminLicences.filter((licence) => licence.status === "active").length} />
            <Metric icon={<CircleHelp />} label="Awaiting payment review" value={adminPayments.filter((payment) => ["pending", "manual_review"].includes(payment.status)).length} />
          </div>
          <div className="admin-split"><div className="table-card"><div className="table-heading"><h3>Recent customers</h3><button onClick={() => setAdminView("customers")}>View all <ArrowRight size={14} /></button></div><DataTable headers={["Customer", "Reference", "Access"]} rows={adminCustomers.slice(0, 5).map((row) => [row.full_name || row.email || "Customer", row.customer_reference, row.access_status])} /></div>
            <div className="table-card"><div className="table-heading"><h3>Recent activity</h3><button onClick={() => setAdminView("activity")}>View log <ArrowRight size={14} /></button></div><div className="activity-list">{auditLogs.slice(0, 5).map((row, i) => <div key={String(row.id ?? i)}><i /><span>{String(row.action ?? "System event")}<small>{new Date(String(row.created_at)).toLocaleString()}</small></span></div>)}{!auditLogs.length && <p className="empty-note">No recorded activity yet.</p>}</div></div></div>
        </>}
        {adminView === "customers" && <div className="table-card"><div className="table-heading"><h3>All customers</h3><span>{adminCustomers.length} records</span></div><DataTable headers={["Name", "Email", "Reference", "Access", "Manage access", "Joined"]} rows={adminCustomers.map((row) => [row.full_name || "—", row.email || "—", row.customer_reference, row.access_status, <select key={row.id} aria-label={`Set access for ${row.email ?? row.customer_reference}`} value={row.access_status} onChange={(e) => void setCustomerStatus(row.id, e.target.value)}><option value="unpaid">Unpaid</option><option value="active">Active</option><option value="suspended">Suspended</option></select>, new Date(row.created_at ?? "").toLocaleDateString()])} /></div>}
        {adminView === "payments" && <div className="table-card"><div className="table-heading"><h3>Payments & verification</h3><span>{adminPayments.length} records</span></div><DataTable headers={["Reference", "Purpose", "Amount", "Status", "Action"]} rows={adminPayments.map((payment) => [payment.payment_reference, payment.purpose.replace("_", " "), formatZar(Number(payment.amount_zar)), payment.status, ["pending", "manual_review"].includes(payment.status) ? <button className="table-action" key={payment.id} onClick={() => void verifyPayment(payment.id)}>Verify payment</button> : "—"])} /></div>}
        {adminView === "products" && <><div className="table-card"><div className="table-heading"><h3>EA catalogue</h3><span>Prices and strategy briefings are master-admin controlled</span></div><DataTable headers={["Product", "Slug", "Price (ZAR)", "Status", "Product details", "Strategy briefing"]} rows={adminProducts.map((product) => [product.name, product.slug, <input aria-label={`Price for ${product.name}`} className="inline-price" key={product.id} defaultValue={product.price_zar ?? ""} placeholder="unset" type="number" min="0" onBlur={(event) => { const val = event.target.value; if (val !== String(product.price_zar ?? "")) void updateProduct(product.id, { price_zar: val ? Number(val) : null }); }} />, <button className="table-action" key={product.id} onClick={() => void updateProduct(product.id, { is_active: !product.is_active })}>{product.is_active ? "Published" : "Hidden · publish"}</button>, <ProductContentEditor key={product.id} product={product} onSave={(patch) => updateProduct(product.id, patch)} />, <ProductBriefingEditor key={product.id} value={product.strategy_briefing} onSave={(strategy_briefing) => updateProduct(product.id, { strategy_briefing })} />])} /></div>
          <form className="admin-form table-card" onSubmit={saveProduct}><div className="table-heading"><h3>Add EA product</h3></div><div className="form-grid"><label>Product name<input value={newProduct.name} onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })} required /></label><label>Slug (optional)<input value={newProduct.slug} onChange={(e) => setNewProduct({ ...newProduct, slug: e.target.value })} /></label><label>Price in ZAR<input type="number" min="0" value={newProduct.price} onChange={(e) => setNewProduct({ ...newProduct, price: e.target.value })} placeholder="Leave blank to set later" /></label><label className="wide-field">Description<input value={newProduct.description} onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })} /></label><label className="wide-field">Strategy briefing<textarea rows={5} value={newProduct.strategy_briefing} onChange={(e) => setNewProduct({ ...newProduct, strategy_briefing: e.target.value })} /></label></div><button className="button button-primary">Create product <ArrowRight size={14} /></button></form></>}
        {adminView === "licences" && <><form className="admin-form table-card" onSubmit={createLicenceForCustomer}><div className="table-heading"><h3>Generate & assign licence</h3><span>Cryptographically generated on server</span></div><div className="form-grid">
          <label>Customer<select value={createLicence.customerId} onChange={(e) => setCreateLicence({ ...createLicence, customerId: e.target.value })} required><option value="">Select customer</option>{adminCustomers.filter((row) => row.access_status === "active").map((row) => <option key={row.id} value={row.id}>{row.full_name || row.email} · {row.customer_reference}</option>)}</select></label>
          <label>EA product<select value={createLicence.productId} onChange={(e) => setCreateLicence({ ...createLicence, productId: e.target.value })} required><option value="">Select product</option>{adminProducts.filter((product) => product.is_active).map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}</select></label>
          <label>Platform<select value={createLicence.platform} onChange={(e) => setCreateLicence({ ...createLicence, platform: e.target.value })}><option>MT5</option><option>MT4</option></select></label>
          <label>Trading account number<input value={createLicence.account} onChange={(e) => setCreateLicence({ ...createLicence, account: e.target.value })} placeholder="Optional" /></label>
          <label className="check-label"><input type="checkbox" checked={createLicence.lifetime} onChange={(e) => setCreateLicence({ ...createLicence, lifetime: e.target.checked })} /> Lifetime licence</label>
          {!createLicence.lifetime && <label>Expires on<input type="date" value={createLicence.expiresAt} onChange={(e) => setCreateLicence({ ...createLicence, expiresAt: e.target.value })} required /></label>}
        </div><button className="button button-primary">Generate & assign <KeyRound size={15} /></button></form>
          <div className="table-card"><div className="table-heading"><h3>Issued licences</h3><span>{adminLicences.length} records</span></div><DataTable headers={["Key", "Product", "Platform", "Status", "Expiry", "Action"]} rows={adminLicences.map((licence) => [<code key={licence.id}>{licence.licence_key}</code>, licence.product?.name ?? "—", licence.platform, licence.status, licence.is_lifetime ? "Lifetime" : licence.expires_at ? new Date(licence.expires_at).toLocaleDateString() : "—", <select key={licence.id} aria-label="Licence status" value={licence.status} onChange={(e) => void setLicenceStatus(licence.id, e.target.value)}><option value="active">Active</option><option value="pending">Pending</option><option value="suspended">Suspend</option><option value="revoked">Revoke</option></select>])} /></div></>}
        {adminView === "files" && <form className="admin-form table-card" onSubmit={uploadVersion}><div className="table-heading"><h3>Upload EA version</h3><span>Source is admin-only; compiled files are licence-gated</span></div><div className="form-grid">
          <label>Product<select value={uploadProductId} onChange={(e) => setUploadProductId(e.target.value)} required><option value="">Select product</option>{adminProducts.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}</select></label>
          <label>Platform<select value={uploadPlatform} onChange={(e) => setUploadPlatform(e.target.value)}><option>MT5</option><option>MT4</option></select></label>
          <label>Version<input value={uploadVersionName} onChange={(e) => setUploadVersionName(e.target.value)} placeholder="1.0.0" required /></label>
          <label>Source file<input type="file" onChange={(e) => setSourceFile(e.target.files?.[0] ?? null)} /></label>
          <label>Compiled file (.ex4 / .ex5)<input type="file" onChange={(e) => setCompiledFile(e.target.files?.[0] ?? null)} /></label>
        </div><button className="button button-primary">Upload version files <ArrowUpRight size={15} /></button></form>}
        {adminView === "support" && <div className="table-card"><div className="table-heading"><h3>Customer support tickets</h3><span>{adminTickets.length} records</span></div>{adminTickets.length ? adminTickets.map((ticket) => <SupportTicketEditor key={ticket.id} ticket={ticket} onSave={(patch) => updateTicket(ticket.id, patch)} />) : <p className="empty-note">No support tickets received.</p>}</div>}
        {adminView === "signals" && <>
          <form className="admin-form table-card" onSubmit={saveSignal}><div className="table-heading"><h3>Publish a signal</h3><span>Signals are informational; they do not represent executed trades</span></div><div className="form-grid">
            <label>Title<input value={newSignal.title} onChange={(event) => setNewSignal({ ...newSignal, title: event.target.value })} required /></label>
            <label>Symbol<input value={newSignal.symbol} onChange={(event) => setNewSignal({ ...newSignal, symbol: event.target.value })} placeholder="Optional, e.g. XAUUSD" /></label>
            <label className="wide-field">Signal details<textarea rows={4} value={newSignal.body} onChange={(event) => setNewSignal({ ...newSignal, body: event.target.value })} required /></label>
            <label className="check-label"><input type="checkbox" checked={newSignal.publish} onChange={(event) => setNewSignal({ ...newSignal, publish: event.target.checked })} /> Publish now</label>
          </div><button className="button button-primary">Save signal <ArrowRight size={14} /></button></form>
          <div className="table-card"><div className="table-heading"><h3>Signal library</h3><span>{adminSignals.length} records</span></div>{adminSignals.map((signal) => <AdminSignalEditor key={signal.id} signal={signal} onSave={(patch) => updateSignal(signal.id, patch)} />)}</div>
        </>}
        {adminView === "platform-links" && <div className="table-card"><div className="table-heading"><h3>Independent platform links</h3><span>Updates are published on the central homepage only</span></div>{adminLinks.map((platform) => <PlatformLinkEditor key={platform.id} platform={platform} onSave={async (patch) => {
          if (!supabase || !platform.id) return;
          const { error } = await supabase.from("platform_links").update(patch).eq("id", platform.id);
          if (error) return notify("Unable to update platform link: " + error.message);
          notify("Platform link updated."); await refresh(); await onRefresh();
        }} />)}</div>}
        {adminView === "activity" && <div className="table-card"><div className="table-heading"><h3>System activity</h3><span>Most recent 15 events</span></div><DataTable headers={["Action", "Entity", "Entity ID", "Actor", "Time"]} rows={auditLogs.map((row) => [String(row.action), String(row.entity_type), String(row.entity_id ?? "—"), String(row.actor_id ?? "System"), new Date(String(row.created_at)).toLocaleString()])} /></div>}
      </section>
    </div>}
    {(customerView || !isAdmin) && <section className="customer-dash" id="customer-overview">
      <div className="dash-heading"><div><div className="eyebrow">CUSTOMER PORTAL / ACCOUNT</div><h1>Good to see you<span>.</span></h1><p>{session.user.email}</p></div><button className="refresh-button" onClick={() => void refresh()} disabled={refreshing}>{refreshing ? "Refreshing…" : "Refresh data"} <ArrowDown size={14} /></button></div>
      <nav className="customer-tabs" aria-label="Customer dashboard">{[["customer-overview", "Overview"], ["customer-licences", "Licences"], ["customer-wallet", "Wallet"], ["customer-signals", "Signals"], ["customer-profile", "Profile"]].map(([id, label]) => <button key={id} onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" })}>{label}</button>)}</nav>
      <div className="customer-welcome"><div className="welcome-avatar"><span>F</span></div><div><span className="eyebrow">YOUR FLOYD'S EA ACCOUNT</span><h2>Welcome to your trading ecosystem.</h2><p>Keep track of verified payments, assigned EAs, and activation requests in one secure place.</p></div><div className="customer-ref"><small>CUSTOMER REFERENCE</small><b>{customer?.customer_reference ?? "Loading…"}</b></div></div>
      <div className="customer-overview"><div className="customer-status"><span>PLATFORM ACCESS</span><b className={customer?.access_status === "active" ? "status-active" : "status-pending"}><i /> {customer?.access_status ?? "Loading"}</b><small>{customer?.access_status === "active" ? "Your once-off access is verified." : "Complete the R250 once-off payment to unlock access."}</small></div><div className="customer-status"><span>ACTIVE KEYS</span><b>{licences.filter((licence) => licence.status === "active").length}</b><small>{licences.length} administrator-assigned licences total.</small></div><div className="customer-status"><span>OPEN SUPPORT</span><b>{tickets.filter((ticket) => !["resolved", "closed"].includes(ticket.status)).length}</b><small>Support requests linked to your account.</small></div></div>
      {customer?.access_status !== "active" && <div className="payment-callout"><div className="callout-icon"><CreditCard /></div><div><b>Request your R250 payment QR code</b><p>We'll open WhatsApp to your FLOYD'S EA payment contact with your references included. Your account unlocks only after the administrator verifies your payment.</p></div><button className="button button-primary" disabled={requestingPayment || !supabase} onClick={() => void requestPaymentQr()}>{requestingPayment ? "Preparing…" : "Request QR on WhatsApp"} <MessageCircle size={15} /></button></div>}
      <div className="customer-columns" id="customer-licences"><section className="customer-panel"><div className="panel-title"><span><KeyRound size={16} /> MY EA LICENCES</span><span>{licences.length} TOTAL</span></div>
        {licences.length ? licences.map((licence) => <article className="licence-card" key={licence.id}><div className="licence-card-top"><div><small>{licence.platform} · {licence.product?.name ?? "EA product"}</small><b><code>{licence.licence_key}</code><button className="copy-key" aria-label="Copy licence key" onClick={() => void navigator.clipboard.writeText(licence.licence_key).then(() => notify("Licence key copied."))}>Copy</button></b></div><span className={`licence-status status-${licence.status}`}>{licence.status}</span></div><div className="licence-meta"><span>{licence.is_lifetime ? "Lifetime" : licence.expires_at ? `Expires ${new Date(licence.expires_at).toLocaleDateString()}` : "No expiry set"}</span><span>{licence.trading_account_number ? `Account · ${licence.trading_account_number}` : "Account not linked"}</span></div><div className="licence-actions"><button className="button button-outline small-button" disabled={licence.status === "revoked" || licence.status === "suspended"} onClick={() => setActivation({ id: licence.id, platform: licence.platform, account: licence.trading_account_number ?? "" })}>Request activation</button><button className="button button-primary small-button" disabled={licence.status !== "active" || customer?.access_status !== "active"} onClick={() => void requestDownload(licence)}><ArrowDown size={14} /> Download EA</button></div>{activationHistory.some((event) => event.licence_id === licence.id) && <details className="strategy-briefing activation-history"><summary>Activation history · {activationHistory.filter((event) => event.licence_id === licence.id).length} events</summary>{activationHistory.filter((event) => event.licence_id === licence.id).map((event) => <div key={event.id}><b>{event.event}</b><span>{event.platform} · {new Date(event.created_at).toLocaleString()}</span></div>)}</details>}{licence.product?.strategy_briefing && <details className="strategy-briefing"><summary>View strategy briefing</summary><pre>{licence.product.strategy_briefing}</pre></details>}</article>)
          : <EmptyState icon={<KeyRound />} title="No EAs assigned yet" text="When the master administrator assigns an EA licence to you, it will appear here." />}
      </section><section className="customer-panel" id="customer-wallet"><div className="panel-title"><span><Wallet size={16} /> WALLET · PAYMENT HISTORY</span><span>{payments.length} RECORDS</span></div><div className="wallet-summary"><span>Verified payments</span><b>{formatZar(payments.filter((payment) => payment.status === "paid").reduce((total, payment) => total + Number(payment.amount_zar), 0))}</b><small>Only manually verified payments are included.</small></div>{payments.length ? <div className="payment-history">{payments.map((payment) => <div key={payment.id}><span><b>{payment.purpose.replace("_", " ")}</b><small>{payment.payment_reference} · {new Date(payment.created_at).toLocaleDateString()}</small></span><span><b>{formatZar(Number(payment.amount_zar))}</b><i className={`payment-status payment-${payment.status}`}>{payment.status}</i></span></div>)}</div> : <EmptyState icon={<Wallet />} title="No payments yet" text="Your secure payment history will appear here." />}</section></div>
      <div className="customer-columns"><section className="customer-panel" id="customer-signals"><div className="panel-title"><span><TrendingUp size={16} /> SIGNAL FEED</span><span>ADMIN-PUBLISHED</span></div><SignalFeed signals={signals} compact /></section>
        <section className="customer-panel" id="customer-profile"><div className="panel-title"><span><Fingerprint size={16} /> PROFILE</span><span>YOUR ACCOUNT</span></div><form className="profile-form" onSubmit={saveProfile}><label>Full name<input value={profileDraft.fullName} onChange={(event) => setProfileDraft({ ...profileDraft, fullName: event.target.value })} required /></label><label>Email address<input value={profile?.email ?? session.user.email ?? ""} readOnly /></label><label>Phone<input value={profileDraft.phone} onChange={(event) => setProfileDraft({ ...profileDraft, phone: event.target.value })} placeholder="Optional" /></label><button className="button button-primary small-button">Save profile <Check size={14} /></button></form></section></div>
      <div className="customer-columns"><section className="customer-panel"><div className="panel-title"><span><MessageCircle size={16} /> SUPPORT TICKETS</span></div><form className="ticket-form" onSubmit={createTicket}><input value={ticketSubject} onChange={(e) => setTicketSubject(e.target.value)} placeholder="Subject" required /><textarea value={ticketMessage} onChange={(e) => setTicketMessage(e.target.value)} placeholder="Tell us how we can help…" rows={3} required /><button className="button button-primary small-button">Send support request <ArrowRight size={14} /></button></form>{tickets.map((ticket) => <div className="ticket-row" key={ticket.id}><span><b>{ticket.subject}</b><small>{new Date(ticket.created_at).toLocaleDateString()}</small></span><i className={`ticket-status ticket-${ticket.status}`}>{ticket.status.replace("_", " ")}</i></div>)}</section>
        <section className="customer-panel help-panel"><div className="panel-title"><span><Headphones size={16} /> NEED HELP?</span></div><p>Our team can help with account access, billing, and EA activation requests.</p>{supportEmail && <a className="text-link" href={`mailto:${supportEmail}`}>Email support <ArrowRight size={14} /></a>}{whatsappNumber && <a className="text-link" href={`https://wa.me/${toInternationalWhatsapp(whatsappNumber)}`} target="_blank" rel="noreferrer">Chat on WhatsApp <ArrowRight size={14} /></a>}</section></div>
    </section>}
    {activation && <ActivationModal activation={activation} setActivation={setActivation} submit={requestActivation} />}
    {!supabase && <div className="config-banner"><LockKeyhole size={15} /> Customer dashboard requires Supabase configuration.</div>}
  </main>;
}

function ActivationModal({ activation, setActivation, submit }: { activation: { id: string; platform: string; account: string }; setActivation: (value: { id: string; platform: string; account: string } | null) => void; submit: (event: FormEvent) => void }) {
  return <div className="modal-backdrop"><div className="auth-modal activation-modal" role="dialog" aria-modal="true"><button className="modal-close" onClick={() => setActivation(null)} aria-label="Close"><X /></button><div className="brand-mark modal-brand"><span><KeyRound size={19} /></span></div><div className="eyebrow">LICENCE ACTIVATION REQUEST</div><h2>Link your trading account.</h2><p>Submitting this request does not activate the EA. The administrator must review and activate the licence.</p><form className="form-stack" onSubmit={submit}><label>Platform<input value={activation.platform} readOnly /></label><label>Trading account number<input value={activation.account} onChange={(event) => setActivation({ ...activation, account: event.target.value })} placeholder="Optional, if required" /></label><button className="button button-primary full-button">Submit activation request <ArrowRight size={15} /></button></form></div></div>;
}

function Metric({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return <div className="metric-card"><span className="metric-icon">{icon}</span><b>{value}</b><small>{label}</small></div>;
}

function ProductBriefingEditor({ value, onSave }: { value: string; onSave: (value: string) => void }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return <details className="inline-editor">
    <summary>{value ? "Edit briefing" : "Add briefing"}</summary>
    <textarea rows={7} value={draft} onChange={(event) => setDraft(event.target.value)} />
    <button className="table-action" onClick={() => onSave(draft)}>Save briefing</button>
  </details>;
}

function SignalFeed({ signals, compact = false }: { signals: Signal[]; compact?: boolean }) {
  if (!signals.length) {
    return <EmptyState icon={<TrendingUp />} title="No published signals yet" text="New administrator-published updates will appear here." />;
  }
  return <div className={compact ? "signal-list compact" : "signal-grid"}>
    {signals.map((signal) => <article className="signal-card" key={signal.id}>
      <div className="signal-card-top"><span>{signal.symbol || "FLOYD'S EA"}</span><time>{signal.published_at ? new Date(signal.published_at).toLocaleString() : "Draft"}</time></div>
      <h3>{signal.title}</h3>
      <p>{signal.body}</p>
    </article>)}
  </div>;
}

function AdminSignalEditor({ signal, onSave }: { signal: Signal; onSave: (patch: Partial<Signal>) => void }) {
  const [draft, setDraft] = useState({ title: signal.title, symbol: signal.symbol ?? "", body: signal.body });
  useEffect(() => setDraft({ title: signal.title, symbol: signal.symbol ?? "", body: signal.body }), [signal]);
  return <article className="admin-signal-editor">
    <div className="signal-card-top"><span>{signal.symbol || "FLOYD'S EA"}</span><time>{signal.published_at ? `Published ${new Date(signal.published_at).toLocaleString()}` : "Draft"}</time></div>
    <div className="signal-edit-fields"><input aria-label="Signal title" value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} /><input aria-label="Signal symbol" value={draft.symbol} onChange={(event) => setDraft({ ...draft, symbol: event.target.value })} /><textarea aria-label="Signal details" rows={3} value={draft.body} onChange={(event) => setDraft({ ...draft, body: event.target.value })} /></div>
    <div className="signal-edit-actions"><button className="table-action" onClick={() => onSave({ ...draft, symbol: draft.symbol.trim() || null })}>Save edits</button><button className="table-action" onClick={() => onSave({ published_at: signal.published_at ? null : new Date().toISOString() })}>{signal.published_at ? "Unpublish" : "Publish"}</button></div>
  </article>;
}

function ProductContentEditor({ product, onSave }: { product: Product; onSave: (patch: Partial<Product>) => void }) {
  const [draft, setDraft] = useState({ name: product.name, slug: product.slug, description: product.description });
  useEffect(() => setDraft({ name: product.name, slug: product.slug, description: product.description }), [product]);
  return <details className="inline-editor">
    <summary>Edit product</summary>
    <input aria-label="Product name" value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
    <input aria-label="Product slug" value={draft.slug} onChange={(event) => setDraft({ ...draft, slug: event.target.value })} />
    <textarea aria-label="Product description" rows={3} value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} />
    <button className="table-action" onClick={() => onSave(draft)}>Save product</button>
  </details>;
}

function SupportTicketEditor({ ticket, onSave }: {
  ticket: Ticket & { customer_id: string; admin_reply: string | null };
  onSave: (patch: { status?: string; admin_reply?: string }) => void;
}) {
  const [reply, setReply] = useState(ticket.admin_reply ?? "");
  useEffect(() => setReply(ticket.admin_reply ?? ""), [ticket.admin_reply]);
  return <article className="admin-ticket">
    <div><b>{ticket.subject}</b><small>{ticket.customer_id} · {new Date(ticket.created_at).toLocaleString()}</small><p>{ticket.message}</p>{ticket.admin_reply && <blockquote>{ticket.admin_reply}</blockquote>}</div>
    <div className="admin-ticket-actions"><select aria-label="Ticket status" value={ticket.status} onChange={(event) => onSave({ status: event.target.value })}><option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option><option value="closed">Closed</option></select><textarea rows={2} placeholder="Reply to customer" value={reply} onChange={(event) => setReply(event.target.value)} /><button className="table-action" onClick={() => onSave({ admin_reply: reply })}>Save reply</button></div>
  </article>;
}

function PlatformLinkEditor({ platform, onSave }: {
  platform: Platform;
  onSave: (patch: Partial<Platform>) => void;
}) {
  const [draft, setDraft] = useState(platform);
  useEffect(() => setDraft(platform), [platform]);
  return <div className="platform-link-editor">
    <div className="platform-link-fields">
      <label>Platform name<input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></label>
      <label>External URL<input type="url" value={draft.url} onChange={(event) => setDraft({ ...draft, url: event.target.value })} /></label>
      <label>Description<input value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} /></label>
    </div>
    <div className="platform-link-actions"><label className="check-label"><input type="checkbox" checked={draft.is_published ?? true} onChange={(event) => setDraft({ ...draft, is_published: event.target.checked })} /> Published</label><button className="table-action" onClick={() => onSave({ name: draft.name, url: draft.url, description: draft.description, is_published: draft.is_published })}>Save link</button></div>
  </div>;
}

function DataTable({ headers, rows }: { headers: string[]; rows: React.ReactNode[][] }) {
  return <div className="table-scroll"><table><thead><tr>{headers.map((header) => <th key={header}>{header}</th>)}</tr></thead><tbody>{rows.length ? rows.map((row, index) => <tr key={index}>{row.map((cell, cellIndex) => <td key={cellIndex}>{cell as React.ReactNode}</td>)}</tr>) : <tr><td className="empty-table" colSpan={headers.length}>No records found.</td></tr>}</tbody></table></div>;
}

function EmptyState({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return <div className="empty-state"><span>{icon}</span><b>{title}</b><p>{text}</p></div>;
}

export default App;

import { lazy, StrictMode, Suspense, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Link,
  NavLink,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import {
  ChefHat,
  ChevronRight,
  FileText,
  House,
  Info,
  MapPin,
  Moon,
  Phone,
  ReceiptText,
  ShieldCheck,
  ShoppingBag,
  Sun,
  Utensils,
} from "lucide-react";
import { type CartLine, type InquiryLine, type Menu, saved, useData } from "./data";
import { cafePhone, cafePhoneLink, whatsappLink } from "./cafe-contact";
import { Customer, Loading, type Shop } from "./shop";
import en from "./i18n/en.json";
import si from "./i18n/si.json";
import ta from "./i18n/ta.json";
import "./styles.css";

const languages = { en, si, ta };
const Staff = lazy(() =>
  import("./staff").then((module) => ({ default: module.Staff })),
);
function App() {
  const location = useLocation();
  const internal = /^\/(admin|cashier|kitchen|waiter|staff)(\/|$)/.test(
    location.pathname,
  );
  const [cart, setCart] = useState<CartLine[]>(() => saved("mc-cart", []));
  const [inquiries, setInquiries] = useState<InquiryLine[]>(() => saved("mc-inquiries", []));
  const [theme, setTheme] = useState(() => saved("mc-theme", "light"));
  const [lang, setLang] = useState<keyof typeof languages>(() =>
    saved("mc-lang", "en"),
  );
  const [online, setOnline] = useState(navigator.onLine);
  const menu = useData<Menu>(internal ? "" : "/menu", 15000);
  const copy = languages[lang] || en;
  useEffect(() => {
    localStorage.setItem("mc-cart", JSON.stringify(cart));
  }, [cart]);
  useEffect(() => {
    localStorage.setItem("mc-inquiries", JSON.stringify(inquiries));
  }, [inquiries]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("mc-theme", JSON.stringify(theme));
  }, [theme]);
  useEffect(() => {
    document.documentElement.lang = lang;
    localStorage.setItem("mc-lang", JSON.stringify(lang));
  }, [lang]);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    addEventListener("online", update);
    addEventListener("offline", update);
    return () => {
      removeEventListener("online", update);
      removeEventListener("offline", update);
    };
  }, []);
  useEffect(() => {
    void window.scrollTo(0, 0);
  }, [location.pathname]);
  const shop: Shop = {
    menu: menu.data,
    loadError: menu.error,
    cart,
    setCart,
    inquiries,
    setInquiries,
    lang,
    copy,
    online,
  };
  const count = [...cart, ...inquiries].reduce((sum, item) => sum + item.quantity, 0);
  return (
    <>
      <a className="skip" href="#content">
        Skip to content
      </a>
      <header className="top">
        <div className="shell top-inner">
          <Link className="brand" to="/">
            <img
              className="brand-logo"
              src="/images/meridien-logo.webp"
              alt="Meridien Cafe"
              width="132"
              height="62"
            />
          </Link>
          {!internal && (
            <nav aria-label="Main navigation">
              <Link to="/menu">{copy.menu}</Link>
              <Link to="/offers">{copy.offers}</Link>
              <Link to="/my-orders">{copy.orders}</Link>
            </nav>
          )}
          <div className="header-actions">
            {!internal && (
              <select
                aria-label="Language"
                value={lang}
                onChange={(e) =>
                  setLang(e.target.value as keyof typeof languages)
                }
              >
                <option value="en">EN</option>
                <option value="si">සිං</option>
                <option value="ta">தமிழ்</option>
              </select>
            )}
            <button
              aria-label="Toggle theme"
              className="icon-button"
              onClick={() => setTheme(theme === "light" ? "dark" : "light")}
            >
              {theme === "light" ? <Moon size={19} /> : <Sun size={19} />}
            </button>
            {!internal && (
              <Link className="button small" to="/cart">
                <ShoppingBag size={17} />
                <span>
                  {copy.cart} · {count}
                </span>
              </Link>
            )}
          </div>
        </div>
      </header>
      {!online && (
        <p className="offline" role="status">
          You’re offline. Reconnect to place orders or send requests.
        </p>
      )}
      <main id="content">
        <Suspense
          fallback={
            <div className="shell section">
              <Loading />
            </div>
          }
        >
          <Routes>
            <Route
              path="*"
              element={internal ? <Staff /> : <Customer shop={shop} />}
            />
          </Routes>
        </Suspense>
      </main>
      {!internal && (
        <>
          <footer className="site-footer">
            <div className="shell footer-inner">
              <div className="footer-brand">
                <Link className="brand" to="/">
                  <img
                    className="brand-logo"
                    src="/images/meridien-logo.webp"
                    alt="Meridien Cafe"
                    width="132"
                    height="62"
                  />
                </Link>
                <a className="footer-phone" href={cafePhoneLink}>
                  <Phone size={16} aria-hidden="true" /> {cafePhone}
                </a>
              </div>
              <nav aria-label="Footer" className="footer-nav">
                <Link to="/about"><Info size={17} aria-hidden="true" /> About</Link>
                <Link to="/contact"><MapPin size={17} aria-hidden="true" /> Contact</Link>
                <Link to="/privacy"><ShieldCheck size={17} aria-hidden="true" /> Privacy</Link>
                <Link to="/terms"><FileText size={17} aria-hidden="true" /> Terms</Link>
                <Link className="footer-staff" to="/staff/login">
                  <ChefHat size={17} aria-hidden="true" /> Staff
                  <ChevronRight className="footer-staff-arrow" size={16} aria-hidden="true" />
                </Link>
              </nav>
            </div>
          </footer>
          <a className="mobile-whatsapp" href={whatsappLink()} aria-label="Chat on WhatsApp">
            <img src="/images/whatsapp.svg" width="27" height="27" alt="" />
          </a>
          <nav aria-label="Mobile navigation" className="mobile-nav">
            <NavLink to="/" end>
              <span className="mobile-nav-icon"><House size={20} aria-hidden="true" /></span>
              <span className="mobile-nav-label">Home</span>
            </NavLink>
            <NavLink to="/menu?view=all">
              <span className="mobile-nav-icon"><Utensils size={19} aria-hidden="true" /></span>
              <span className="mobile-nav-label">{copy.menu}</span>
            </NavLink>
            <NavLink to="/my-orders">
              <span className="mobile-nav-icon"><ReceiptText size={20} aria-hidden="true" /></span>
              <span className="mobile-nav-label">{copy.orders}</span>
            </NavLink>
            <NavLink to="/cart" aria-label={count > 0 ? `${copy.cart} (${count})` : copy.cart}>
              <span className="mobile-nav-icon">
                <ShoppingBag size={20} aria-hidden="true" />
                {count > 0 && <span className="mobile-cart-count" aria-hidden="true">{count}</span>}
              </span>
              <span className="mobile-nav-label">{copy.cart}</span>
            </NavLink>
          </nav>
        </>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
if (import.meta.env.PROD && "serviceWorker" in navigator)
  void navigator.serviceWorker.register("/sw.js").catch(console.error);

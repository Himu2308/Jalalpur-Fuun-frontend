"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { apiFetch } from "@/lib/api";
import { clearUserSession, getUser, getUserToken } from "@/lib/auth";
import { addLine, getCart, setCart } from "@/lib/cart";
import GameVariantSheet from "@/components/GameVariantSheet";
import HeroCarousel from "@/components/HeroCarousel";
import {
  CONTACT,
  DEMO_RIDE_PHOTOS,
  GALLERY,
  mapEmbedUrl,
  mapLinkUrl,
  rideKind,
} from "@/lib/siteContent";

// Public home page. Anyone can browse; booking asks for a login first, then resumes the booking.
const BOOK_AFTER_LOGIN = "bookAfterLogin";
const inr = (n) => `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

// Drawn fallback shown when an activity has no photo (or the photo fails to load).
const ART = {
  kart: (
    <svg viewBox="0 0 300 160"><ellipse cx="150" cy="144" rx="120" ry="9" fill="#0004" /><path d="M40 110 L58 80 Q66 70 90 68 L190 66 Q215 66 232 86 L262 106 Q270 114 262 122 L50 124Q36 124 40 110Z" fill="#fff4e6" /><path d="M92 82 L100 72 L186 70 L204 84Z" fill="#2e1007" /><circle cx="130" cy="58" r="16" fill="#fff" /><path d="M114 58 Q130 40 146 58Z" fill="#b23c0e" /><g fill="#1d0b05"><circle cx="76" cy="128" r="22" /><circle cx="226" cy="128" r="22" /></g><g fill="#b23c0e"><circle cx="76" cy="128" r="9" /><circle cx="226" cy="128" r="9" /></g></svg>
  ),
  buggy: (
    <svg viewBox="0 0 300 160"><ellipse cx="150" cy="146" rx="125" ry="9" fill="#0004" /><path d="M60 112 L84 92 L214 92 L246 112 L246 124 L60 124Z" fill="#fff4e6" /><path d="M96 92 L112 40 L196 40 L214 92 M154 40 L154 92 M112 40 L90 40" stroke="#2e1007" strokeWidth="6" fill="none" strokeLinecap="round" /><circle cx="140" cy="64" r="13" fill="#fff" /><path d="M127 64 Q140 48 153 64Z" fill="#b23c0e" /><g fill="#1d0b05"><circle cx="84" cy="124" r="26" /><circle cx="222" cy="124" r="26" /></g><g fill="#f28a2e"><circle cx="84" cy="124" r="11" /><circle cx="222" cy="124" r="11" /></g></svg>
  ),
  bike: (
    <svg viewBox="0 0 300 160"><ellipse cx="150" cy="146" rx="115" ry="9" fill="#0004" /><g fill="#1d0b05"><circle cx="70" cy="118" r="30" /><circle cx="232" cy="118" r="30" /></g><g fill="#f28a2e"><circle cx="70" cy="118" r="11" /><circle cx="232" cy="118" r="11" /></g><path d="M70 118 L120 72 L176 72 L232 118 M120 72 L150 118 L176 72" stroke="#fff4e6" strokeWidth="7" fill="none" strokeLinejoin="round" strokeLinecap="round" /><path d="M104 66 L176 66 L168 78 L112 78Z" fill="#2e1007" /><path d="M196 58 L232 52" stroke="#fff4e6" strokeWidth="6" strokeLinecap="round" /><circle cx="128" cy="40" r="14" fill="#fff" /><path d="M114 40 Q128 24 142 40Z" fill="#b23c0e" /><path d="M128 54 L120 72" stroke="#fff" strokeWidth="9" strokeLinecap="round" /></svg>
  ),
};
const CARD_COLORS = [
  ["#f28a2e", "#7a2a0a"],
  ["#d9651b", "#4a1d0d"],
  ["#c24a12", "#2e1007"],
];

function rideFacts(game) {
  const facts = [];
  if (game.min_age) facts.push(`Age ${game.min_age}`);
  const minutes = game.variants.map((v) => v.minutes);
  if (minutes.length) {
    const lo = Math.min(...minutes);
    const hi = Math.max(...minutes);
    facts.push(lo === hi ? `${lo} min` : `${lo}–${hi} min`);
  }
  facts.push("Gear included");
  return facts;
}

function RideCard({ game, index, inCart, onBook }) {
  const comingSoon = game.status === "coming_soon";
  const kind = rideKind(game);
  const photo = game.image_url || (kind && DEMO_RIDE_PHOTOS[kind]);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [c1, c2] = CARD_COLORS[index % CARD_COLORS.length];
  const hasVariants = game.variants.length > 0;
  const fromPrice = hasVariants ? Math.min(...game.variants.map((v) => Number(v.pricePerPerson))) : Number(game.price_per_person);

  return (
    <article className={`lp-card ${comingSoon ? "soon" : ""}`}>
      <div className="lp-art" style={{ background: `linear-gradient(150deg, ${c1}, ${c2})` }}>
        {(!photo || photoFailed) && <div className="lp-art-svg">{ART[kind] || ART.kart}</div>}
        {photo && !photoFailed && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="" loading="lazy" onError={() => setPhotoFailed(true)} />
        )}
        <span className="lp-tag">{comingSoon ? "Coming soon" : game.badge || (index === 0 ? "Most loved" : "Adventure")}</span>
        {!comingSoon && game.isWeekend && hasVariants && <span className="lp-tag lp-tag-right">Weekend prices</span>}
      </div>
      <div className="lp-card-body">
        <h3>{game.name}</h3>
        {game.description && <p>{game.description}</p>}
        <div className="lp-facts">
          {rideFacts(game).map((f) => (
            <span key={f}>{f}</span>
          ))}
        </div>
        <div className="lp-buy">
          {comingSoon ? (
            <div className="lp-price lp-price-soon">Opening soon</div>
          ) : (
            <div className="lp-price">
              {hasVariants && <small>from </small>}
              {inr(fromPrice)} <small>/ rider</small>
            </div>
          )}
          {comingSoon ? (
            <button className="lp-btn lp-btn-dark" disabled>Coming soon</button>
          ) : (
            <button className="lp-btn lp-btn-dark" onClick={() => onBook(game)}>
              {inCart ? `In cart · ${inCart}` : "Book now"}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export default function HomePage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [games, setGames] = useState(null);
  const [error, setError] = useState("");
  const [cart, setCartState] = useState([]);
  const [sheetGame, setSheetGame] = useState(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [navSolid, setNavSolid] = useState(false);
  const [toast, setToast] = useState("");
  const resumed = useRef(false);
  const toastTimer = useRef(null);

  useEffect(() => {
    const token = getUserToken();
    const saved = getUser();
    // A login is complete once the customer has a phone number (Google users add one after signing in).
    if (token && saved?.phone) setUser(saved);
    setCartState(getCart());

    apiFetch("/games")
      .then((data) => setGames(data.games))
      .catch((err) => setError(err.message || "Could not load rides"));

    const onScroll = () => setNavSolid(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const liveGames = useMemo(() => (games || []).filter((g) => g.status !== "coming_soon"), [games]);

  function flash(message) {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 2600);
  }

  function book(game) {
    if (!game) return;
    if (!user) {
      // Remember what they wanted, log in, and come back to it.
      try {
        sessionStorage.setItem(BOOK_AFTER_LOGIN, game.key);
      } catch {
        // ignore: they'll just pick the ride again after logging in
      }
      router.push("/login");
      return;
    }
    if (game.variants.length > 0) {
      setSheetGame(game);
      return;
    }
    const next = addLine(cart, {
      gameKey: game.key,
      gameName: game.name,
      imageUrl: game.image_url,
      variantId: null,
      variantLabel: null,
      pricePerPerson: Number(game.price_per_person),
      quantity: 1,
    });
    setCartState(next);
    setCart(next);
    flash(`${game.name} added to your cart`);
  }

  // Back from the login page: open the ride they tapped before logging in.
  useEffect(() => {
    if (resumed.current || !user || !games) return;
    resumed.current = true;
    let key = null;
    try {
      key = sessionStorage.getItem(BOOK_AFTER_LOGIN);
      sessionStorage.removeItem(BOOK_AFTER_LOGIN);
    } catch {
      // ignore
    }
    const game = key && liveGames.find((g) => g.key === key);
    if (game) book(game);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, games]);

  function addVariantLine(line) {
    const next = addLine(cart, line);
    setCartState(next);
    setCart(next);
    flash(`${line.gameName} added to your cart`);
  }

  async function logout() {
    setAccountOpen(false);
    try {
      await apiFetch("/auth/logout", { method: "POST", token: getUserToken() });
    } catch {
      // clear locally anyway
    }
    clearUserSession();
    setUser(null);
  }

  const cartCount = cart.reduce((sum, l) => sum + l.quantity, 0);
  const cartTotal = cart.reduce((sum, l) => sum + l.quantity * l.pricePerPerson, 0);
  const inCart = (game) => cart.filter((l) => l.gameKey === game.key).reduce((s, l) => s + l.quantity, 0);
  const firstName = user?.name?.split(" ")[0] || "Explorer";
  const firstLive = liveGames[0];

  return (
    <main className={`lp ${cartCount ? "lp-has-cart" : ""}`} id="top">
      {/* ---------- Nav ---------- */}
      <nav className={`lp-nav ${navSolid ? "solid" : ""}`}>
        <div className="lp-wrap lp-nav-row">
          <a className="lp-logo" href="#top" aria-label="Jalalpur Fuun home">
            <Image src="/jalalpur-logo.png" alt="Jalalpur Fuun" width={700} height={354} priority />
          </a>
          <ul>
            <li><a href="#rides">Rides</a></li>
            <li><a href="#gallery">Gallery</a></li>
            <li><a href="#how">How it works</a></li>
            <li><a href="#safety">Safety</a></li>
            <li><a href="#visit">Visit us</a></li>
          </ul>
          <div className="lp-nav-actions">
            <Link className="lp-btn lp-btn-line lp-hide-sm" href="/my-bookings">My bookings</Link>
            {user ? (
              <button className="lp-avatar" onClick={() => setAccountOpen((o) => !o)} aria-label="Account menu" aria-expanded={accountOpen}>
                {firstName.charAt(0).toUpperCase()}
              </button>
            ) : (
              <Link className="lp-btn lp-btn-line" href="/login">Log in</Link>
            )}
            <button className="lp-btn lp-hide-sm" onClick={() => book(firstLive)} disabled={!firstLive}>Book now</button>
          </div>
        </div>
        {accountOpen && user && (
          <>
            <button className="lp-menu-backdrop" aria-label="Close account menu" onClick={() => setAccountOpen(false)} />
            <div className="lp-menu" role="menu">
              <div className="lp-menu-user">
                <strong>{user.name || "Your account"}</strong>
                <small>{user.phone ? `+91 ${user.phone}` : user.email}</small>
              </div>
              <Link role="menuitem" href="/my-bookings">My bookings</Link>
              <button role="menuitem" onClick={logout}>Log out</button>
            </div>
          </>
        )}
      </nav>

      {/* ---------- Hero ---------- */}
      <header className="lp-hero">
        <HeroCarousel />
        <div className="lp-wrap lp-hero-grid">
          <div>
            {user?.name && <span className="lp-hello">Hello, {firstName}</span>}
            <h1>Ready for your <em>next adventure?</em></h1>
            <p>Go-karting, dirt buggy and dirt bike rides, all in one place. Pick your thrill, book in seconds, and get your QR ticket instantly.</p>
            <div className="lp-cta">
              <button className="lp-btn" onClick={() => book(firstLive)} disabled={!firstLive}>Book a ride</button>
              <a className="lp-btn lp-btn-line" href="#rides">See the rides</a>
            </div>
          </div>
        </div>
        <div className="lp-dust" />
      </header>

      <div className="lp-strip">
        <div className="lp-wrap">
          <div><i>⚡</i> Instant booking</div>
          <div><i>✓</i> Safe and supervised</div>
          <div><i>★</i> Top-rated experiences</div>
          <div><i>🎟</i> Digital QR tickets</div>
        </div>
      </div>

      {/* ---------- Rides (from the database) ---------- */}
      <section id="rides" className="lp-section">
        <div className="lp-wrap">
          <div className="lp-head">
            <h2>Choose your <em>thrill</em></h2>
            <p>Prices are per rider for one session{games?.[0]?.isWeekend ? " — weekend prices apply today" : ""}.</p>
          </div>
          {error && <p className="lp-error">{error}</p>}
          <div className="lp-cards">
            {!games && !error && [0, 1, 2].map((i) => <div key={i} className="lp-card lp-skeleton" />)}
            {games?.map((game, i) => (
              <RideCard key={game.key} game={game} index={i} inCart={inCart(game)} onBook={book} />
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Gallery ---------- */}
      <section id="gallery" className="lp-section lp-pt0">
        <div className="lp-wrap">
          <div className="lp-head"><h2>See the <em>action</em></h2><p>Moments from the track.</p></div>
          <div className="lp-gal">
            {GALLERY.map((g, i) => (
              <figure key={g.src} className={i === 0 ? "g1" : ""}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={g.src} alt={g.alt} loading="lazy" onError={(e) => e.currentTarget.parentElement.remove()} />
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- How it works ---------- */}
      <section id="how" className="lp-section lp-how">
        <div className="lp-wrap">
          <div className="lp-head"><h2>Book in four taps</h2><p>No queue at the counter. Your QR ticket is in My bookings, ready to show at the gate.</p></div>
          <div className="lp-steps">
            <div className="lp-step"><h3>Pick a ride</h3><p>Choose your ride, how long you want to race, and how many riders.</p></div>
            <div className="lp-step"><h3>Log in</h3><p>Continue with Google or just your 10-digit mobile number.</p></div>
            <div className="lp-step"><h3>Pay securely</h3><p>Pay online in seconds with UPI, cards or net banking.</p></div>
            <div className="lp-step"><h3>Ride</h3><p>Show your QR ticket at the gate, gear up and go. Tickets are valid for the day you book.</p></div>
          </div>
        </div>
      </section>

      {/* ---------- Safety ---------- */}
      <section id="safety" className="lp-section lp-safe">
        <div className="lp-wrap lp-safe-grid">
          <div>
            <h2>Big thrills. <em>Zero shortcuts</em> on safety.</h2>
            <p>Every rider gets a briefing before the engine starts, and our track staff stay with you throughout the session.</p>
          </div>
          <ul>
            <li><i>✓</i> Helmets and protective gear provided for every ride</li>
            <li><i>✓</i> Safety briefing for first-time riders</li>
            <li><i>✓</i> Trained marshals on every track</li>
            <li><i>✓</i> Age and experience limits clearly listed on each ride</li>
          </ul>
        </div>
      </section>

      {/* ---------- Visit ---------- */}
      <section id="visit" className="lp-section">
        <div className="lp-wrap">
          <div className="lp-head"><h2>Visit the <em>arena</em></h2><p>Walk in or book ahead. We&apos;re open every day.</p></div>
          <div className="lp-visit">
            <div className="lp-info">
              <div><b>Open daily</b>{CONTACT.hours}</div>
              <div><b>Call or WhatsApp</b><a href={CONTACT.phoneHref}>{CONTACT.phoneDisplay}</a></div>
              <div><b>Find us</b><a href={mapLinkUrl(CONTACT.mapQuery)} target="_blank" rel="noopener noreferrer">Get directions on Google Maps</a></div>
            </div>
            <div className="lp-map">
              <iframe title="Jalalpur Fuun on Google Maps" src={mapEmbedUrl(CONTACT.mapQuery)} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
            </div>
          </div>
        </div>
      </section>

      <footer className="lp-footer" id="contact">
        <div className="lp-wrap">
          <div>
            <a className="lp-footer-logo" href="#top">Jalalpur <b>Fuun</b></a>
            <p>{CONTACT.tagline}</p>
          </div>
          <div>
            <p>Call or WhatsApp: <a href={CONTACT.phoneHref}>{CONTACT.phoneDisplay}</a></p>
            <p>Open daily, {CONTACT.hours}</p>
          </div>
          <p>© {new Date().getFullYear()} Jalalpur Fuun</p>
        </div>
      </footer>

      {sheetGame && <GameVariantSheet game={sheetGame} onClose={() => setSheetGame(null)} onAdd={addVariantLine} />}

      {toast && <div className="lp-toast" role="status">{toast}</div>}

      {cartCount > 0 && (
        <div className="home-cart-dock">
          <button onClick={() => router.push("/checkout")}>
            <span className="home-cart-count">
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path d="M5 7h14l-1.4 7.2a2 2 0 0 1-2 1.6H8.4a2 2 0 0 1-2-1.6L5 7Zm0 0-.7-2H2.8M9 20h.01M17 20h.01" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <i>{cartCount}</i>
            </span>
            <span className="home-cart-label"><small>YOUR CART</small><strong>{cartCount} ticket{cartCount > 1 ? "s" : ""}</strong></span>
            <span className="home-cart-total"><small>{inr(cartTotal)}</small><strong>Checkout <i>→</i></strong></span>
          </button>
        </div>
      )}
    </main>
  );
}

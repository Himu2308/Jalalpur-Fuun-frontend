import { Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import BottomNav from "@/components/BottomNav";
import SessionCheck from "@/components/SessionCheck";

// Fonts for the public home page design (used via the --lp-serif / --lp-sans CSS variables).
const fraunces = Fraunces({ subsets: ["latin"], style: ["normal", "italic"], weight: ["400", "500", "600"], variable: "--lp-serif", display: "swap" });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--lp-sans", display: "swap" });

export default function CustomerLayout({ children }) {
  return (
    <div className={`${fraunces.variable} ${jakarta.variable}`}>
      <SessionCheck />
      <div className="customer-main">{children}</div>
      <BottomNav />
    </div>
  );
}

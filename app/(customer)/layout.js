import BottomNav from "@/components/BottomNav";
import SessionCheck from "@/components/SessionCheck";

export default function CustomerLayout({ children }) {
  return (
    <>
      <SessionCheck />
      <div style={{ paddingBottom: 76 }}>{children}</div>
      <BottomNav />
    </>
  );
}

/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import CarLoadingArtwork from "../../../components/LoadingScreen/CarLoadingArtwork.jsx";
import AdminHeader from "../layout/AdminHeader.jsx";
import { useLoadingHeader } from "./admin-loading-header.js";
import "./AdminContentLoading.scss";

export default function AdminContentLoading({ label, showHeader = false }) {
  const loadingHeader = useLoadingHeader();
  return (
    <>
      {showHeader && loadingHeader && (
        <AdminHeader {...loadingHeader} actions={[]} showBadge={false} />
      )}
      <div className="admin-content-loading" role="status" aria-live="polite">
        <CarLoadingArtwork />
        <span className="admin-content-loading__brand">Ren Rental</span>
        <span className="admin-content-loading__label">{label}</span>
      </div>
    </>
  );
}

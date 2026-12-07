/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export function isLocalMockAdminRecords() {
  return (
    import.meta.env.DEV &&
    import.meta.env.VITE_USE_MOCK_ADMIN_RECORDS === "true" &&
    LOOPBACK_HOSTS.has(window.location.hostname)
  );
}

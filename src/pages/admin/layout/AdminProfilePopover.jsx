import { useEffect, useId, useRef, useState } from "react";
import { ADMIN_PATHS } from "../admin-routes.js";
import { clearIntakeDrafts } from "../shared/intake-drafts.js";
import "./AdminProfilePopover.scss";

export default function AdminProfilePopover({
  preferences,
  label,
  onNavigate,
  themeState,
}) {
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(Date.now);
  const [themeError, setThemeError] = useState(false);
  const [saving, setSaving] = useState(false);
  const root = useRef(null);
  const trigger = useRef(null);
  const id = useId();
  const profile = preferences?.profile;
  const session = preferences?.session;
  const started = Date.parse(session?.startedAt);
  const lastLogin = Date.parse(session?.lastLoginAt);
  const minutes = Math.floor((now - started) / 60000);
  const duration =
    Number.isFinite(minutes) && minutes >= 0
      ? `${Math.floor(minutes / 60)}h ${minutes % 60}m`
      : null;
  const name = profile?.name || label;
  const allowed = (page) => preferences?.allowedPages?.includes(page);
  const theme = themeState?.preferences?.theme || preferences?.theme;
  const catalog = themeState?.quickCatalog || themeState?.catalog;

  useEffect(() => {
    if (!open) return undefined;
    const outside = (event) => {
      if (!root.current?.contains(event.target)) setOpen(false);
    };
    const escape = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  function navigate(path) {
    setOpen(false);
    onNavigate?.(path);
  }

  async function selectTheme(themeId) {
    setSaving(true);
    setThemeError(false);
    try {
      await themeState.applyQuickTheme(themeId);
    } catch {
      setThemeError(true);
    } finally {
      setSaving(false);
    }
  }

  function toggle() {
    setNow(Date.now());
    if (!open && allowed("settings") && !catalog) {
      themeState?.loadQuickCatalog().catch(() => setThemeError(true));
    }
    setOpen(!open);
  }

  const links = [
    {
      label: "Security Settings",
      icon: "shield",
      path: allowed("settings") ? ADMIN_PATHS.settings + "#security" : null,
    },
    {
      label: "Activity History",
      icon: "history",
      path: allowed("activity-history") ? ADMIN_PATHS.activity : null,
    },
  ];
  return (
    <div className="admin-profile" ref={root}>
      <button
        type="button"
        ref={trigger}
        className="admin-profile-trigger"
        aria-expanded={open}
        aria-controls={id}
        onClick={toggle}
      >
        <span>Profile</span>
        <span className="admin-profile-avatar" aria-hidden="true">
          <svg
            viewBox="0 0 24 24"
            width="14"
            height="14"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="8" r="3" />
            <path d="M5.5 19v-1.5c0-2.5 3-4.5 6.5-4.5s6.5 2 6.5 4.5V19z" />
          </svg>
        </span>
      </button>
      {open && (
        <section
          id={id}
          className="admin-profile-panel"
          aria-label="Account and profile"
        >
          <div className="admin-profile-identity">
            <span className="admin-profile-initials" aria-hidden="true">
              {name
                .trim()
                .split(/\s+/)
                .slice(0, 2)
                .map((part) => part[0])
                .join("")
                .toUpperCase()}
            </span>
            <div className="admin-profile-person">
              <div className="admin-profile-name">
                <strong>{name}</strong>
              </div>
              {profile?.email && <p>{profile.email}</p>}
            </div>
          </div>
          <div className="admin-profile-links">
            {links.map((link) => (
              <button
                type="button"
                key={link.label}
                disabled={!link.path}
                title={!link.path ? "Not available in this console" : undefined}
                onClick={() => link.path && navigate(link.path)}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  {link.icon}
                </span>
                <span>{link.label}</span>
                <span
                  className="material-symbols-outlined admin-profile-chevron"
                  aria-hidden="true"
                >
                  chevron_right
                </span>
              </button>
            ))}
            {(duration || Number.isFinite(lastLogin)) && (
              <div className="admin-profile-session">
                {duration && (
                  <div>
                    <span>Active Session</span>
                    <strong>{duration}</strong>
                  </div>
                )}
                {Number.isFinite(lastLogin) && (
                  <div>
                    <span>Last Login</span>
                    <strong>
                      {new Intl.DateTimeFormat("en-IN", {
                        dateStyle: "medium",
                        timeStyle: "short",
                        timeZone: "Asia/Kolkata",
                      }).format(lastLogin)}
                    </strong>
                  </div>
                )}
              </div>
            )}
            {catalog && allowed("settings") && (
              <div className="admin-profile-theme">
                <div className="admin-profile-theme-heading">
                  <span>Quick Theme</span>
                  <strong>{theme?.label || theme?.name}</strong>
                </div>
                <div className="admin-profile-theme-grid">
                  {catalog.themes
                    .filter((item) =>
                      ["gold", "slate", "charcoal-emerald", "light"].includes(
                        item.id,
                      ),
                    )
                    .map((item) => {
                      const selected = item.id === theme?.id;
                      return (
                        <button
                          type="button"
                          key={item.id}
                          disabled={saving}
                          aria-pressed={selected}
                          onClick={() => selectTheme(item.id)}
                        >
                          <span
                            className="admin-profile-swatches"
                            aria-hidden="true"
                          >
                            {item.colors.slice(0, 2).map((color) => (
                              <i key={color} style={{ background: color }} />
                            ))}
                          </span>
                          <span>
                            {{
                              slate: "Midnight Slate",
                              "charcoal-emerald": "Emerald Noir",
                            }[item.id] || item.label}
                          </span>
                          <span
                            className="admin-profile-check"
                            aria-hidden="true"
                            style={{
                              visibility: selected ? "visible" : "hidden",
                            }}
                          >
                            <svg
                              width="14"
                              height="14"
                              viewBox="0 0 24 24"
                              fill="currentColor"
                            >
                              <path d="m12 1 3 3 4-.5.9 4L23 10l-2 3 1 4-4 1-3 4-3-2-4 2-2-4-4-1 1-4-2-3 3-2.5L5 3.5l4 .5z" />
                              <path
                                d="m8 12 3 3 5-6"
                                fill="none"
                                stroke="var(--admin-surface-container-lowest, var(--color-surface-container-lowest))"
                                strokeWidth="2.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                          </span>
                        </button>
                      );
                    })}
                </div>
                {themeError && (
                  <p role="alert">Theme could not be loaded or saved.</p>
                )}
              </div>
            )}
          </div>
          <div className="admin-profile-actions">
            {allowed("settings") && (
              <button
                type="button"
                onClick={() => navigate(ADMIN_PATHS.settings)}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  settings
                </span>
                Settings
              </button>
            )}
            <a
              onClick={clearIntakeDrafts}
              href={`/cdn-cgi/access/logout?returnTo=${encodeURIComponent(window.location.origin + "/")}`}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                logout
              </span>
              Sign Out
            </a>
          </div>
        </section>
      )}
    </div>
  );
}

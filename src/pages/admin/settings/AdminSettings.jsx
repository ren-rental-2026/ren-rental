/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import AdminContentLoading from "../shared/AdminContentLoading.jsx";
import { useContext, useState } from "react";
import AdminHeader from "../layout/AdminHeader.jsx";
import { Field, DropdownField } from "../shared/AdminFormComponents.jsx";
import { AdminThemeContext } from "../shared/admin-theme-context.js";
import "./AdminSettings.scss";
import { useAdminPermission } from "../shared/admin-content-context.js";
import { clearIntakeDrafts } from "../shared/intake-drafts.js";

function SettingsPanel({ tab, values, themeState }) {
  const canWrite = useAdminPermission("settings:write");
  return (
    <section
      className="settings-panel"
      role="tabpanel"
      id={"settings-panel-" + tab.id}
      aria-labelledby={"settings-tab-" + tab.id}
    >
      <div className="settings-panel-heading">
        <span className="material-symbols-outlined" aria-hidden="true">
          {tab.icon}
        </span>
        <div>
          <h2>{tab.title}</h2>
          <p>{tab.description}</p>
        </div>
        {tab.badge && <small>{tab.badge}</small>}
      </div>
      {tab.id === "security" && (
        <a
          className="settings-logout-button"
          onClick={clearIntakeDrafts}
          href={`/cdn-cgi/access/logout?returnTo=${encodeURIComponent(window.location.origin + "/")}`}
        >
          <span className="material-symbols-outlined" aria-hidden="true">
            logout
          </span>
          {tab.actions.logout}
        </a>
      )}
      {tab.id === "themes" && (
        <div className="settings-theme-grid">
          {themeState.catalog.themes.map((theme) => (
            <button
              type="button"
              key={theme.id}
              className={
                "settings-theme " +
                (themeState.selectedId === theme.id ? "selected" : "")
              }
              aria-pressed={themeState.selectedId === theme.id}
              onClick={() => themeState.selectTheme(theme.id)}
              disabled={!canWrite || themeState.saving}
              aria-label={theme.label}
            >
              <span className="settings-theme-top">
                <span className="settings-swatches">
                  {theme.colors.map((color) => (
                    <i key={color} style={{ background: color }} />
                  ))}
                </span>
                <span className="settings-theme-selection">
                  {themeState.selectedId === theme.id
                    ? tab.actions.current
                    : tab.actions.apply}
                </span>
              </span>
              <strong>{theme.label}</strong>
              <span>{theme.description}</span>
            </button>
          ))}
        </div>
      )}
      <div className="settings-fields">
        {tab.fields.map((field) =>
          field.type === "switch" ? (
            <div className="settings-switch-row" key={field.key}>
              <div>
                <strong>{field.label}</strong>
                <p>{field.description}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-label={field.label}
                aria-checked={Boolean(values[field.key])}
                disabled={!canWrite || field.disabled || themeState.saving}
                onClick={() =>
                  themeState.updateField(tab.id, field.key, !values[field.key])
                }
                className={"settings-switch " + (values[field.key] ? "on" : "")}
              >
                <span />
              </button>
            </div>
          ) : field.type === "select" ? (
            <div key={field.key} className="settings-select">
              <DropdownField
                label={field.label}
                value={values[field.key] ?? ""}
                placeholder="—"
                onChange={(value) =>
                  themeState.updateField(tab.id, field.key, value)
                }
                options={field.options.map((option) => ({
                  label: field.optionLabels?.[option] ?? option,
                  value: option,
                  disabled: !canWrite || field.disabled || themeState.saving,
                }))}
              />
            </div>
          ) : (
            <Field
              key={field.key}
              label={field.label}
              value={values[field.key] ?? ""}
              onChange={(event) =>
                themeState.updateField(tab.id, field.key, event.target.value)
              }
              readOnly={!canWrite || field.disabled || themeState.saving}
            />
          ),
        )}
      </div>
    </section>
  );
}

export default function AdminSettings({ header }) {
  const [tabId, setTabId] = useState(() =>
    window.location.hash === "#security" ? "security" : null,
  );
  const themeState = useContext(AdminThemeContext);
  const { settings, requestError, saving, saveStatus, dirty } = themeState;
  const canWrite = useAdminPermission("settings:write");
  const content = settings?.content;
  const selectedTab = tabId ?? content?.tabs[0]?.id;
  const tab = content?.tabs.find((item) => item.id === selectedTab);
  return (
    <div className="settings-page">
      <AdminHeader
        breadcrumbTrail="settings"
        header={header}
        showBadge={false}
        actions={[]}
        trailingContent={
          content &&
          canWrite && (
            <div className="settings-theme-actions">
              {tab?.id === "themes" && (
                <button
                  type="button"
                  className="settings-reset-button"
                  disabled={saving}
                  onClick={themeState.reset}
                >
                  {tab.actions.reset}
                </button>
              )}
              <button
                type="button"
                className="settings-reset-button"
                disabled={!dirty || saving}
                onClick={themeState.cancel}
              >
                {
                  content.tabs.find((item) => item.id === "themes").actions
                    .cancel
                }
              </button>
              <button
                type="button"
                className="settings-save-button"
                disabled={!dirty || saving}
                onClick={themeState.save}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  save
                </span>
                {content.tabs.find((item) => item.id === "themes").actions.save}
              </button>
            </div>
          )
        }
      />
      <div
        className="settings-tabs"
        role="tablist"
        aria-label={header.title}
        onKeyDown={(event) => {
          const tabs = Array.from(
            event.currentTarget.querySelectorAll('[role="tab"]'),
          );
          const index = tabs.indexOf(event.target);
          if (index < 0) return;
          let next;
          if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
          else if (event.key === "ArrowLeft")
            next = (index + tabs.length - 1) % tabs.length;
          else if (event.key === "Home") next = 0;
          else if (event.key === "End") next = tabs.length - 1;
          else return;
          event.preventDefault();
          tabs[next]?.focus();
          tabs[next]?.click();
        }}
      >
        {content?.tabs.map((item) => (
          <button
            type="button"
            role="tab"
            key={item.id}
            id={"settings-tab-" + item.id}
            aria-controls={"settings-panel-" + item.id}
            aria-selected={selectedTab === item.id}
            tabIndex={selectedTab === item.id ? 0 : -1}
            onClick={() => setTabId(item.id)}
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              {item.icon}
            </span>
            {item.label}
          </button>
        ))}
      </div>
      {requestError ? (
        <div role="alert">
          Settings could not be loaded.{" "}
          <button type="button" onClick={themeState.retry}>
            Try again
          </button>
        </div>
      ) : tab ? (
        <>
          {saveStatus && (
            <p
              role={saveStatus === "saved" ? "status" : "alert"}
              className="settings-theme-status"
            >
              {content.tabs.find((item) => item.id === "themes").actions[
                saveStatus
              ] ?? saveStatus}
            </p>
          )}
          <SettingsPanel
            tab={tab}
            values={themeState.draft?.[tab.id] ?? {}}
            themeState={themeState}
          />
        </>
      ) : (
        <AdminContentLoading label="Loading settings…" />
      )}
    </div>
  );
}

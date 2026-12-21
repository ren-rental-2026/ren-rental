/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { useAdminContent } from "../shared/admin-content-context.js";
import { ADMIN_NAVIGATION_PATHS } from "../admin-routes.js";
import "./AdminSidebar.scss";

function navigationGroups(items) {
  return items
    .slice()
    .map((item) => ({
      ...item,
      path: ADMIN_NAVIGATION_PATHS[item.id] || item.path,
    }))
    .sort((left, right) => left.sortOrder - right.sortOrder)
    .reduce((groups, item) => {
      const group = groups.find((entry) => entry.id === item.section);
      if (group) {
        group.items.push(item);
      } else {
        groups.push({
          id: item.section,
          label: item.sectionLabel,
          items: [item],
        });
      }
      return groups;
    }, []);
}

export default function AdminSidebar({
  menuOpen,
  onNavigate,
  onCollapse,
  showCollapseButton,
}) {
  const { brandName, navigationItems, systemStatus } = useAdminContent();
  const currentPath = window.location.pathname;
  const groups = navigationGroups(navigationItems);
  const activeItem = groups
    .flatMap((group) => group.items)
    .filter(
      (item) =>
        currentPath === item.path ||
        (currentPath.startsWith(`${item.path}/`) &&
          (item.id === "vehicles" || currentPath !== `${item.path}/new`)),
    )
    .sort((left, right) => right.path.length - left.path.length)[0];

  return (
    <aside
      id="admin-sidebar"
      className={`admin-sidebar ${menuOpen ? "admin-sidebar--open" : ""} fixed left-0 top-0 h-full w-72 bg-surface-container-lowest border-r border-outline-variant/30 z-50 flex flex-col justify-between`}
    >
      <div className="flex flex-col">
        <div className="h-20 px-6 flex items-center border-b border-outline-variant/20 bg-surface-container-lowest/80">
          <span className="font-headline-md text-body-md font-bold tracking-widest text-on-surface">
            {brandName}
          </span>
          {showCollapseButton && (
            <button
              type="button"
              className="admin-sidebar-collapse"
              aria-label="Hide sidebar"
              aria-controls="admin-sidebar"
              aria-expanded={true}
              onClick={onCollapse}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                menu_open
              </span>
            </button>
          )}
        </div>
        <div className="p-4">
          <nav
            className="flex flex-col gap-1"
            data-active-classes="bg-surface-container-high text-primary border-l-2 border-primary font-bold"
          >
            {groups.map((group) => (
              <div className="flex flex-col gap-1" key={group.id}>
                <div className="px-3 py-2 text-outline font-label-caps text-[11px] tracking-wider uppercase first:mt-0 mt-4">
                  {group.label}
                </div>
                {group.items.map((item) => {
                  const isActive = activeItem?.id === item.id;
                  return (
                    <a
                      aria-current={isActive ? "page" : undefined}
                      className={
                        "flex items-center gap-3 px-3 py-2.5 rounded-sm text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-all duration-150" +
                        (isActive
                          ? " bg-surface-container-high text-primary border-l-2 border-primary font-bold"
                          : "")
                      }
                      href={item.path}
                      key={item.id}
                      onClick={(event) => {
                        if (
                          event.ctrlKey ||
                          event.metaKey ||
                          event.shiftKey ||
                          event.altKey
                        )
                          return;
                        event.preventDefault();
                        onNavigate(item.path);
                      }}
                    >
                      <span
                        aria-hidden="true"
                        className="material-symbols-outlined text-[18px]"
                      >
                        {item.icon}
                      </span>
                      <span className="font-body-md text-[14px]">
                        {item.label}
                      </span>
                    </a>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>
      </div>
      <div className="p-4 border-t border-outline-variant/20 bg-surface-container-lowest">
        <div className="flex items-center justify-between px-3 py-2 rounded bg-surface-container-low border border-outline-variant/30">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse"></span>
            <span className="font-label-caps text-on-surface-variant text-[10px] tracking-widest uppercase">
              {systemStatus.label}
            </span>
          </div>
          <span className="material-symbols-outlined text-outline text-[16px]">
            {systemStatus.icon}
          </span>
        </div>
      </div>
    </aside>
  );
}

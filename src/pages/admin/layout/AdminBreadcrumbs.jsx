/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { Fragment } from "react";
import { useAdminContent } from "../shared/admin-content-context.js";

export default function AdminBreadcrumbs({
  trail,
  className = "flex items-center gap-2 font-label-caps text-[11px] uppercase tracking-wider text-on-surface-variant",
  itemClassName,
  separatorClassName = "text-outline",
  currentClassName = "font-semibold text-primary",
}) {
  const { navigation, navigationItems } = useAdminContent();
  const labels = {
    ...Object.fromEntries(navigationItems.map(({ id, label }) => [id, label])),
    ...navigation.labels,
  };
  const items =
    navigation.breadcrumbTrails[trail] ??
    (trail === "dashboard" ? ["admin", "dashboard"] : []);

  return (
    <nav aria-label={navigation.breadcrumbLabel} className={className}>
      {items.map((key, index) => (
        <Fragment key={key}>
          {index > 0 && (
            <span aria-hidden="true" className={separatorClassName}>
              /
            </span>
          )}
          {index === items.length - 1 ? (
            <span aria-current="page" className={currentClassName}>
              {labels[key]}
            </span>
          ) : (
            <span className={itemClassName}>{labels[key]}</span>
          )}
        </Fragment>
      ))}
    </nav>
  );
}

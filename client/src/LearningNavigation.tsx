import { useState } from "react";

export interface LearningTopicItem {
  id: string;
  title: string;
  targetId?: string;
  completed?: boolean;
  locked?: boolean;
}

export interface LearningTopicGroup {
  id: string;
  title: string;
  items: LearningTopicItem[];
}

export function TopicBreadcrumbs({ items }: { items: Array<{ label: string; onClick?: () => void }> }) {
  return (
    <nav className="breadcrumbs" aria-label="Breadcrumb">
      {items.map((item, index) => (
        <span className="breadcrumb-item" key={`${item.label}-${index}`}>
          {index > 0 && <span aria-hidden="true">/</span>}
          {item.onClick
            ? <button type="button" className="text-action" onClick={item.onClick}>{item.label}</button>
            : <span aria-current={index === items.length - 1 ? "page" : undefined}>{item.label}</span>}
        </span>
      ))}
    </nav>
  );
}

export function TopicPager({
  previous,
  next,
}: {
  previous: { label: string; onClick: () => void } | null;
  next: { label: string; onClick: () => void } | null;
}) {
  return (
    <nav className="topic-pager" aria-label="Previous and next topic">
      <button type="button" className="secondary-button compact" disabled={!previous} onClick={previous?.onClick}>
        ← {previous?.label ?? "Previous topic"}
      </button>
      <button type="button" className="secondary-button compact" disabled={!next} onClick={next?.onClick}>
        {next?.label ?? "Next topic"} →
      </button>
    </nav>
  );
}

export default function TopicSidebar({
  title,
  groups,
  activeId,
  onSelect,
}: {
  title: string;
  groups: LearningTopicGroup[];
  activeId: string;
  onSelect: (item: LearningTopicItem) => void;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const select = (item: LearningTopicItem) => {
    if (item.locked) return;
    onSelect(item);
    setMobileOpen(false);
  };

  return (
    <div className={`topic-sidebar-shell${mobileOpen ? " topic-sidebar-shell-open" : ""}`}>
      <button
        className="topic-drawer-trigger secondary-button compact"
        type="button"
        aria-expanded={mobileOpen}
        aria-controls="learning-topic-sidebar"
        onClick={() => setMobileOpen((open) => !open)}
      >
        {mobileOpen ? "Close topics" : "Browse topics"}
      </button>
      {mobileOpen && (
        <button
          type="button"
          className="topic-sidebar-backdrop"
          aria-label="Close topic menu"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <aside
        id="learning-topic-sidebar"
        className={`learning-topic-sidebar${collapsed ? " topic-sidebar-collapsed" : ""}${mobileOpen ? " topic-sidebar-mobile-open" : ""}`}
        aria-label={title}
        style={{ width: collapsed ? 58 : 228 }}
      >
        <div className="topic-sidebar-heading">
          {(!collapsed || mobileOpen) && <strong>{title}</strong>}
          <button
            type="button"
            className="topic-sidebar-collapse"
            aria-label={collapsed ? "Expand topic list" : "Collapse topic list"}
            aria-expanded={!collapsed}
            onClick={() => setCollapsed((value) => !value)}
          >
            {collapsed ? "›" : "‹"}
          </button>
        </div>
        <div className="topic-sidebar-groups">
          {groups.map((group) => (
            <section className="topic-sidebar-group" key={group.id} aria-label={group.title}>
              {(!collapsed || mobileOpen) && <h2>{group.title}</h2>}
              {group.items.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  className={`topic-sidebar-item${activeId === item.id ? " topic-sidebar-item-active" : ""}${item.completed ? " topic-sidebar-item-complete" : ""}`}
                  disabled={item.locked}
                  aria-current={activeId === item.id ? "location" : undefined}
                  aria-label={`${item.title}${item.completed ? ", completed" : ""}${item.locked ? ", locked" : ""}`}
                  title={collapsed ? item.title : undefined}
                  onClick={() => select(item)}
                >
                  <span className="topic-sidebar-status" aria-hidden="true">
                    {item.locked
                      ? <svg viewBox="0 0 16 16" width="12" height="12" focusable="false"><rect x="3" y="7" width="10" height="7" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M5 7V5a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
                      : item.completed ? "✓" : "·"}
                  </span>
                  {(!collapsed || mobileOpen) && <span>{item.title}</span>}
                </button>
              ))}
            </section>
          ))}
        </div>
      </aside>
    </div>
  );
}

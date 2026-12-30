// https://mui.com/material-ui/react-list/#SelectedListItem.tsx

import { useState } from "react";

import ListItemLink from "./ListItemLink";

import { usePathname } from "@/i18n/navigation";

import { Collapse, List } from "@mui/material";

import type { NavItem } from "@/types/navItem";

import { isPathWithin } from "@/utils/href";

interface SelectedListItemProps {
  item: NavItem;
  level?: number;
}

const isSelected = (
  { children = [], path, to }: NavItem,
  pathname: string,
): boolean => {
  const basePath = (path ?? to)?.split("?")[0];

  return basePath
    ? isPathWithin(pathname, basePath)
    : children.some((child) => isSelected(child, pathname));
};

const SelectedListItem = ({
  item: { badge, children, icon, label, onClick, path, slot: Slot, to },
  level = 0,
}: SelectedListItemProps) => {
  const pathname = usePathname();
  const selected = isSelected({ children, path, to }, pathname);

  const [open, setOpen] = useState(selected);

  if (Slot) return <Slot level={level} />;

  const isExpandable = Boolean(children?.length);
  const href = to && !isExpandable ? to : undefined;

  const handleClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (isExpandable) {
      event.stopPropagation();
      setOpen((prev) => !prev);

      return;
    }

    onClick?.();
  };

  return (
    <>
      <ListItemLink
        badge={badge}
        href={href}
        icon={icon}
        isExpandable={isExpandable}
        label={label}
        level={level}
        onClick={handleClick}
        open={open}
        selected={selected}
      />
      {isExpandable && (
        <Collapse component="li" in={open} timeout="auto" unmountOnExit>
          <List disablePadding>
            {children!.map((child, index) => (
              <SelectedListItem
                item={child}
                key={child.path || `${level + 1}-${index}`}
                level={level + 1}
              />
            ))}
          </List>
        </Collapse>
      )}
    </>
  );
};

export default SelectedListItem;

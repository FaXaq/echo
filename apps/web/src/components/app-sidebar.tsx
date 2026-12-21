import * as React from "react";
import { formatForDisplay } from "@tanstack/react-hotkeys";
import { Trans } from "@lingui/react/macro";
import { Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { VersionSwitcher } from "@/components/version-switcher";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { useNavigation } from "@/hooks/use-navigation";
import { Link, useNavigate } from "@tanstack/react-router";

export const SEARCH_HOTKEY = "Mod+K";

export function AppSidebar({
  onSearch,
  ...props
}: React.ComponentProps<typeof Sidebar> & { onSearch: () => void }) {
  const { orgOptions, activeOrganization, setActiveOrganization, navGroups } = useNavigation();
  const navigate = useNavigate();
  const { setOpenMobile } = useSidebar();

  const activeOrgId = activeOrganization?.id ?? orgOptions[0]?.id ?? "";
  const versions = orgOptions.map((o) => ({
    id: o.id,
    name: o.name,
    isPersonal: o.isPersonal,
    logoPattern: o.logoPattern,
  }));

  const handleOrgSelect = (id: string) => {
    const org = orgOptions.find((o) => o.id === id);
    if (org) setActiveOrganization(org);
  };

  return (
    <Sidebar {...props}>
      <SidebarHeader>
        <VersionSwitcher
          versions={versions}
          currentVersion={activeOrgId}
          onSelect={handleOrgSelect}
          onCreateNew={() => navigate({ to: "/projects/new" })}
        />
        <Button
          type="button"
          variant="outline"
          className="w-full justify-start"
          onClick={() => {
            setOpenMobile(false);
            onSearch();
          }}
        >
          <Search data-icon="inline-start" className="text-muted-foreground" />
          <span className="font-normal text-muted-foreground">
            <Trans>Search</Trans>
          </span>
          <KbdGroup className="ms-auto hidden md:inline-flex">
            {formatForDisplay(SEARCH_HOTKEY, { parts: true }).map((key) => (
              <Kbd key={key}>{key}</Kbd>
            ))}
          </KbdGroup>
        </Button>
      </SidebarHeader>
      <SidebarContent>
        {navGroups.map((group) => (
          <SidebarGroup key={group.title ?? "main"}>
            {group.title && <SidebarGroupLabel>{group.title}</SidebarGroupLabel>}
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      isActive={item.isActive}
                      render={
                        <Link
                          to={item.to}
                          params={item.params}
                          onClick={() => setOpenMobile(false)}
                        />
                      }
                    >
                      {item.title}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
}

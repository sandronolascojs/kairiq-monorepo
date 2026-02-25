"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useAppsArchive, useAppsListAll } from "@/features/my-apps/api";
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
  SidebarFooter,
  SidebarSeparator,
} from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  LayoutDashboard,
  Search,
  Smartphone,
  KeyRound,
  Users,
  Settings,
  MoreHorizontal,
  ExternalLink,
  Archive,
} from "lucide-react";
import { STALE } from "@/lib/query-client";
import { Logo } from "@/components/logo";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/search", label: "Search", icon: Search },
  { href: "/apps", label: "My Apps", icon: Smartphone },
  { href: "/keywords", label: "Keywords", icon: KeyRound },
  { href: "/competitors", label: "Competitors", icon: Users },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppSidebar() {
  const pathname = usePathname();
  const apps = useAppsListAll({ staleTime: STALE.medium });
  const archiveApp = useAppsArchive();

  return (
    <Sidebar>
      <SidebarHeader>
        <Link
          href="/dashboard"
          className="flex items-center gap-2 px-2 py-1 font-semibold"
          aria-label="Kairiq home"
        >
          <Logo size={20} />
          <span>Kairiq</span>
        </Link>
      </SidebarHeader>

      <SidebarContent>
        {/* Main navigation */}
        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => {
                const isActive =
                  item.href === "/dashboard"
                    ? pathname === "/" || pathname === "/dashboard"
                    : pathname.startsWith(item.href);
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton asChild isActive={isActive}>
                      <Link href={item.href}>
                        <item.icon className="h-4 w-4" aria-hidden="true" />
                        <span>{item.label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarSeparator />

        {/* Quick Access: My Apps */}
        <SidebarGroup>
          <SidebarGroupLabel>My Apps</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {apps.isLoading ? (
                <>
                  {Array.from({ length: 3 }).map((_, i) => (
                    <SidebarMenuItem key={i}>
                      <div className="flex items-center gap-2 px-2 py-1.5" aria-hidden="true">
                        <Skeleton className="h-6 w-6 rounded-md shrink-0" />
                        <Skeleton className="h-4 w-24" />
                      </div>
                    </SidebarMenuItem>
                  ))}
                </>
              ) : apps.data && apps.data.length > 0 ? (
                apps.data.map((app) => {
                  const isActive = pathname === `/apps/${app.id}`;
                  return (
                    <SidebarMenuItem key={app.id} className="group/app-item flex items-center">
                      <SidebarMenuButton asChild isActive={isActive} className="flex-1 min-w-0">
                        <Link href={`/apps/${app.id}`} title={app.appName}>
                          <Image
                            src={app.iconUrl}
                            alt=""
                            width={20}
                            height={20}
                            className="rounded shrink-0"
                            unoptimized
                          />
                          <span className="truncate">{app.appName}</span>
                        </Link>
                      </SidebarMenuButton>

                      {/* Options dropdown — visible on hover */}
                      <DropdownMenu>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="ml-auto h-6 w-6 shrink-0 opacity-0 group-hover/app-item:opacity-100 focus:opacity-100 transition-opacity"
                                aria-label={`Options for ${app.appName}`}
                              >
                                <MoreHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                              </Button>
                            </DropdownMenuTrigger>
                          </TooltipTrigger>
                          <TooltipContent side="right">Options</TooltipContent>
                        </Tooltip>
                        <DropdownMenuContent align="end" side="right">
                          <DropdownMenuItem asChild>
                            <a
                              href={`https://apps.apple.com/app/id${app.appId}`}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <ExternalLink className="mr-2 h-3.5 w-3.5" aria-hidden="true" />
                              Open in App Store
                            </a>
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
                            onClick={() =>
                              archiveApp.mutate(
                                { id: app.id },
                                {
                                  onSuccess: () => toast.success("App archived"),
                                },
                              )
                            }
                          >
                            <Archive className="mr-2 h-3.5 w-3.5" aria-hidden="true" />
                            Archive
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </SidebarMenuItem>
                  );
                })
              ) : (
                <SidebarMenuItem>
                  <div className="px-2 py-2 text-xs text-muted-foreground">
                    No apps tracked yet.{" "}
                    <Link
                      href="/apps"
                      className="text-primary underline underline-offset-2"
                    >
                      Add one
                    </Link>
                  </div>
                </SidebarMenuItem>
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <div className="px-2 py-2">
          <p className="text-xs text-muted-foreground">Kairiq MVP v0.1</p>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}

import { AppShell } from "@/components/chat/app-shell";

export default function AuthenticatedLayout({ children }: LayoutProps<"/">) {
  return <AppShell>{children}</AppShell>;
}

import type { AuthRole, AuthSession } from "@/lib/auth";
import { AgencyAdminDashboard } from "./AgencyAdminDashboard";
import { ArtistDashboard } from "./ArtistDashboard";
import { SuperAdminDashboard } from "./SuperAdminDashboard";
import { UserDashboard } from "./UserDashboard";

interface RoleDashboardProps {
  role: AuthRole;
  session: AuthSession;
}

export function RoleDashboard({ role, session }: RoleDashboardProps) {
  const props = {
    nickname: session.user.nickname,
    roleLabel: role,
    session,
  };

  switch (role) {
    case "ARTIST":
      return <ArtistDashboard {...props} />;
    case "AGENCY_ADMIN":
      return <AgencyAdminDashboard {...props} />;
    case "SUPER_ADMIN":
      return <SuperAdminDashboard {...props} />;
    case "USER":
    default:
      return <UserDashboard {...props} />;
  }
}

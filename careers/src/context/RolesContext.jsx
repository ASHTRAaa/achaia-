import { createContext, useContext, useEffect, useState } from "react";
import { OPEN_ROLES } from "../data/roles";
import { fetchPublicRoles } from "../lib/rolesApi";

const RolesContext = createContext({
  roles: OPEN_ROLES.map((r) => ({ ...r, status: "open", acceptingApplications: true })),
  loading: false,
  source: "static",
});

export function RolesProvider({ children }) {
  const [state, setState] = useState({
    roles: OPEN_ROLES.map((r) => ({ ...r, status: "open", acceptingApplications: true })),
    loading: true,
    source: "static",
  });

  useEffect(() => {
    let active = true;
    fetchPublicRoles().then((res) => {
      if (!active) return;
      setState({ roles: res.roles, loading: false, source: res.source });
    });
    return () => {
      active = false;
    };
  }, []);

  return <RolesContext.Provider value={state}>{children}</RolesContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useRoles() {
  return useContext(RolesContext);
}


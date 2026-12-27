import { createContext, useContext } from 'react';

export const DashboardContext = createContext<Record<string, any>>({});

export function useDashboardContext() {
  return useContext(DashboardContext);
}

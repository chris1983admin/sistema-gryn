
'use client';

import React, { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { User, onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, setDoc, onSnapshot, getDoc, updateDoc } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { Loader2 } from 'lucide-react';
import type { RouteSheetEntry } from '@/components/admin/route-sheet-generator';

// --- TYPE DEFINITIONS ---
export type Role = 'Administración' | 'Despacho' | 'Reparto';

export type DeliveryRecord = Record<string, number>;

export type ClientFormValues = {
    id?: number;
    apellido: string;
    nombre: string;
    dni?: string;
    telefono: string;
    direccion: string;
    barrio: string;
    zona: string;
    esEmpresa: boolean;
    estado: 'Activo' | 'Inactivo';
    envasesEnPosesion: DeliveryRecord;
};

export type InventoryItem = {
  id: string;
  name: string;
  stock: number;
};
export type FullInventoryItem = InventoryItem & {
    icon: React.ComponentType<{ className?: string }>;
};
export type Shipment = { [key: string]: number };

export type PendingReturn = {
    llenos: Shipment;
    vacios: Shipment;
}

export type HistoryEntry = {
    id: string;
    timestamp: string;
    role: Role;
    action: string;
    details: string;
};

export type DiscrepancyReport = {
    timestamp: string;
    items: Array<{
        id: string;
        name: string;
        expected: number;
        actual: number;
        difference: number;
    }>;
};

export type ArchivedRouteSheet = {
    date: string; // ISO date string
    sheet: RouteSheetEntry[];
};


// Represents the entire application state stored in Firestore
export interface AppState {
  clients: ClientFormValues[];
  despachoInventory: InventoryItem[];
  repartoInventory: InventoryItem[];
  lastShipment: Shipment | null;
  pendingReturn: PendingReturn | null;
  history: HistoryEntry[];
  routeSheet: RouteSheetEntry[];
  discrepancyReport: DiscrepancyReport | null;
  historyRouteSheets: ArchivedRouteSheet[];
}

// --- AUTH CONTEXT ---
interface AuthContextType extends AppState {
  user: User | null;
  userRole: string | null;
  loading: boolean;
  login: (email: string, pass: string, role: string) => Promise<void>;
  logout: () => Promise<void>;
  // Setters now update a part of the global state
  setClients: (value: React.SetStateAction<ClientFormValues[]>) => Promise<void>;
  setDespachoInventory: (value: React.SetStateAction<InventoryItem[]>) => Promise<void>;
  setRepartoInventory: (value: React.SetStateAction<InventoryItem[]>) => Promise<void>;
  setLastShipment: (value: React.SetStateAction<Shipment | null>) => Promise<void>;
  setPendingReturn: (value: React.SetStateAction<PendingReturn | null>) => Promise<void>;
  logHistory: (action: string, details: string, roleOverride?: Role) => Promise<void>;
  setRouteSheet: (value: React.SetStateAction<RouteSheetEntry[]>) => Promise<void>;
  setDiscrepancyReport: (value: React.SetStateAction<DiscrepancyReport | null>) => Promise<void>;
  setHistoryRouteSheets: (value: React.SetStateAction<ArchivedRouteSheet[]>) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// --- PREDEFINED DATA ---
const predefinedUsers: { [email: string]: string } = {
  'admin@gryn.com': 'admin',
  'despacho@gryn.com': 'despacho',
  'reparto@gryn.com': 'reparto'
};

const defaultAppState: AppState = {
    clients: [],
    despachoInventory: [
      { id: 'bidon20L', name: 'Bidón 20L', stock: 100 },
      { id: 'bidon10L', name: 'Bidón 10L', stock: 50 },
      { id: 'sifonSoda', name: 'Sifón de Soda', stock: 75 },
    ],
    repartoInventory: [],
    lastShipment: null,
    pendingReturn: null,
    history: [],
    routeSheet: [],
    discrepancyReport: null,
    historyRouteSheets: [],
};


export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  
  // App state is now a single object
  const [appState, setAppState] = useState<AppState>(defaultAppState);
  
  const router = useRouter();
  const pathname = usePathname();

  // Unified Firestore data synchronization
  useEffect(() => {
    const docRef = doc(db, 'appData', 'state');
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setLoading(true);
      if (currentUser) {
        const role = predefinedUsers[currentUser.email || ''];
        setUser(currentUser);
        setUserRole(role || null);

        const unsubDoc = onSnapshot(docRef, (docSnap) => {
          if (docSnap.exists()) {
            // Ensure all fields from AppState are present, using defaults for any missing ones
            const data = docSnap.data();
            const newState = { ...defaultAppState, ...data };
            setAppState(newState);
          } else {
            setDoc(docRef, defaultAppState).catch(err => console.error("Failed to create app state doc:", err));
          }
           if(role && pathname === '/') {
              router.push(`/${role}`);
            }
          setLoading(false);
        }, (error) => {
          console.error("Error syncing app state:", error);
          setLoading(false);
        });
        return () => unsubDoc();
      } else {
        setUser(null);
        setUserRole(null);
        setAppState(defaultAppState);
        if(pathname !== '/') {
            router.push('/');
        }
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [pathname, router]);

  // --- DATA SETTERS (Now update a field in the single state document) ---
  const createSetter = <K extends keyof AppState>(fieldName: K) =>
    useCallback(async (value: React.SetStateAction<AppState[K]>) => {
        const docRef = doc(db, 'appData', 'state');
        try {
            const currentStateDoc = await getDoc(docRef);
            const currentState = currentStateDoc.exists() ? (currentStateDoc.data() as AppState) : defaultAppState;

            const newValue = typeof value === 'function'
                ? (value as (prevState: AppState[K]) => AppState[K])(currentState[fieldName])
                : value;
            
            await updateDoc(docRef, { [fieldName]: newValue });
        } catch (error) {
            console.error(`Firestore update failed for ${fieldName}`, error);
            if (error instanceof Error && 'code' in error && (error as any).code === 'not-found') {
                console.log(`Document not found for ${fieldName}, attempting to create it.`);
                 const currentState = defaultAppState;
                 const newValue = typeof value === 'function'
                    ? (value as (prevState: AppState[K]) => AppState[K])(currentState[fieldName])
                    : value;
                await setDoc(docRef, { ...currentState, [fieldName]: newValue });
            }
        }
    }, []);

  const setClients = createSetter('clients');
  const setDespachoInventory = createSetter('despachoInventory');
  const setRepartoInventory = createSetter('repartoInventory');
  const setLastShipment = createSetter('lastShipment');
  const setPendingReturn = createSetter('pendingReturn');
  const setRouteSheet = createSetter('routeSheet');
  const setDiscrepancyReport = createSetter('discrepancyReport');
  const setHistoryRouteSheets = createSetter('historyRouteSheets');


  const logHistory = useCallback(async (action: string, details: string, roleOverride?: Role) => {
      const roleMap: { [key: string]: Role } = {
          'admin': 'Administración',
          'despacho': 'Despacho',
          'reparto': 'Reparto',
      };
      
      const loggedInRole = userRole ? roleMap[userRole] : null;
      if (!loggedInRole && !roleOverride) return;

      const newEntry: HistoryEntry = {
          id: `${Date.now()}-${Math.random()}`,
          timestamp: new Date().toISOString(),
          role: roleOverride || loggedInRole!,
          action,
          details,
      };

      const docRef = doc(db, 'appData', 'state');
      try {
          const docSnap = await getDoc(docRef);
          const currentHistory = (docSnap.data() as AppState | undefined)?.history || [];
          const newHistory = [newEntry, ...currentHistory];
          await updateDoc(docRef, { history: newHistory });
      } catch (error) {
          console.error("Firestore update failed for history", error);
      }
  }, [userRole]);
  
  const login = async (email: string, pass: string, role: string) => {
    const expectedRole = predefinedUsers[email];
    if (expectedRole !== role) {
      throw new Error('El rol seleccionado no coincide con el usuario.');
    }
    await signInWithEmailAndPassword(auth, email, pass);
  };

  const logout = async () => {
    await signOut(auth);
  };

  // Route protection
  useEffect(() => {
    if (loading) return;

    const isAuthPage = pathname === '/';
    const privateRoutePrefixes = ['/admin', '/despacho', '/reparto'];
    const isPrivateRoute = privateRoutePrefixes.some(prefix => pathname.startsWith(prefix));

    if (!userRole) {
      if (isPrivateRoute) {
        router.push('/');
      }
    } else {
      if (isAuthPage) {
        router.push(`/${userRole}`);
      }
      else if (isPrivateRoute && !pathname.startsWith(`/${userRole}`)) {
        router.push(`/${userRole}`);
      }
    }
  }, [userRole, loading, pathname, router]);


  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-16 w-16 animate-spin text-primary" />
      </div>
    );
  }

  const contextValue = {
    user,
    userRole,
    loading,
    login,
    logout,
    ...appState,
    setClients,
    setDespachoInventory,
    setRepartoInventory,
    setLastShipment,
    setPendingReturn,
    logHistory,
    setRouteSheet,
    setDiscrepancyReport,
    setHistoryRouteSheets,
  };

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth debe ser usado dentro de un AuthProvider');
  }
  return context;
};

export function withAuth<P extends object>(Component: React.ComponentType<P>) {
  return function AuthenticatedComponent(props: P) {
    const { loading, userRole, user } = useAuth();
    
    if (loading || !user) {
       return (
        <div className="flex min-h-screen items-center justify-center">
          <Loader2 className="h-16 w-16 animate-spin text-primary" />
        </div>
      );
    }
    
    return <Component {...props} />;
  };
}

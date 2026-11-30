import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth, db } from '@/components/precifique-bordado/lib/firebase';
import { doc, onSnapshot, setDoc, getDoc } from 'firebase/firestore';
import { OperationType, FirestoreErrorInfo } from '@/components/precifique-bordado/types';

interface UserProfile {
  uid?: string;
  email?: string;
  role: 'ADMIN' | 'ARTESÃ';
  status: 'AUTORIZADA' | 'BLOQUEADA';
  displayName?: string;
  phoneNumber?: string;
  photoURL?: string;
  createdAt?: string;
}

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType>({ user: null, profile: null, loading: true });

export const useAuth = () => useContext(AuthContext);

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

const defaultMasterUser: any = {
  uid: 'diane_master_precifique_bordado',
  email: 'dianearts58@gmail.com',
  displayName: 'Diane Artes',
  photoURL: 'https://lh3.googleusercontent.com/d/1TGOJ9wz6mVLHumy0WGsFI78Zt-Pu3-Uw',
};

const defaultMasterProfile: UserProfile = {
  uid: 'diane_master_precifique_bordado',
  email: 'dianearts58@gmail.com',
  role: 'ADMIN',
  status: 'AUTORIZADA',
  displayName: 'Diane Artes',
  phoneNumber: '86999550248',
  photoURL: 'https://lh3.googleusercontent.com/d/1TGOJ9wz6mVLHumy0WGsFI78Zt-Pu3-Uw',
};

export const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(defaultMasterUser);
  const [profile, setProfile] = useState<UserProfile | null>(defaultMasterProfile);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let unsubscribeProfile: (() => void) | undefined;

    const unsubscribeAuth = onAuthStateChanged(auth, (firebaseUser) => {
      if (unsubscribeProfile) unsubscribeProfile();
      
      if (firebaseUser) {
        setUser(firebaseUser);
        const masterData: UserProfile = {
          uid: firebaseUser.uid,
          email: firebaseUser.email || 'dianearts58@gmail.com',
          role: 'ADMIN',
          status: 'AUTORIZADA',
          displayName: firebaseUser.displayName || 'Diane Artes',
          phoneNumber: '86999550248',
          photoURL: firebaseUser.photoURL || defaultMasterProfile.photoURL,
        };
        setProfile(masterData);

        unsubscribeProfile = onSnapshot(doc(db, 'users', firebaseUser.uid), (docSnap) => {
          if (docSnap.exists()) {
            const data = docSnap.data() as UserProfile;
            setProfile({ ...data, role: 'ADMIN', status: 'AUTORIZADA' });
          } else {
            setDoc(doc(db, 'users', firebaseUser.uid), masterData, { merge: true }).catch(() => {});
          }
        }, () => {
          setProfile(masterData);
        });
      } else {
        setUser(defaultMasterUser);
        setProfile(defaultMasterProfile);
      }
      setLoading(false);
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeProfile) unsubscribeProfile();
    };
  }, []);

  return (
    <AuthContext.Provider value={{ user, profile, loading }}>
      {children}
    </AuthContext.Provider>
  );
};


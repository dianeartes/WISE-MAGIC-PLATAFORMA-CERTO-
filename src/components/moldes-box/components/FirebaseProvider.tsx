import React, { createContext, useContext, useState } from 'react';

interface AuthContextType {
  user: any | null;
  userProfile: any | null;
  loading: boolean;
  isAdmin: boolean;
  isAuthorized: boolean;
  error: string | null;
}

const defaultUser = {
  uid: 'diane-arts-admin',
  displayName: 'Diane Arts',
  email: 'dianearts58@gmail.com',
};

const defaultProfile = {
  uid: 'diane-arts-admin',
  displayName: 'Diane Arts',
  email: 'dianearts58@gmail.com',
  role: 'admin',
  isAuthorized: true,
  whatsapp: '(86) 99955-0248',
};

const AuthContext = createContext<AuthContextType>({
  user: defaultUser,
  userProfile: defaultProfile,
  loading: false,
  isAdmin: true,
  isAuthorized: true,
  error: null,
});

export const useAuth = () => useContext(AuthContext);

export const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user] = useState<any>(defaultUser);
  const [userProfile] = useState<any>(defaultProfile);

  const value: AuthContextType = {
    user,
    userProfile,
    loading: false,
    isAdmin: true,
    isAuthorized: true,
    error: null,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

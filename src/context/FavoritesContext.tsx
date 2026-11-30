import React, { createContext, useContext, useState, useEffect } from 'react';

export interface FavoriteTool {
  id: string;
  title: string;
  lines?: string[];
  gradient: string;
  shadow?: string;
  category?: string;
}

interface FavoritesContextType {
  favorites: FavoriteTool[];
  isFavorite: (id: string) => boolean;
  toggleFavorite: (tool: FavoriteTool) => void;
}

const FavoritesContext = createContext<FavoritesContextType | undefined>(undefined);

export const FavoritesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [favorites, setFavorites] = useState<FavoriteTool[]>(() => {
    try {
      const saved = localStorage.getItem('wisemagic_favorites');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('wisemagic_favorites', JSON.stringify(favorites));
    } catch {
      // ignore
    }
  }, [favorites]);

  const isFavorite = (id: string) => favorites.some((f) => f.id === id);

  const toggleFavorite = (tool: FavoriteTool) => {
    setFavorites((prev) => {
      const exists = prev.some((f) => f.id === tool.id);
      if (exists) {
        return prev.filter((f) => f.id !== tool.id);
      } else {
        return [...prev, tool];
      }
    });
  };

  return (
    <FavoritesContext.Provider value={{ favorites, isFavorite, toggleFavorite }}>
      {children}
    </FavoritesContext.Provider>
  );
};

export const useFavorites = () => {
  const context = useContext(FavoritesContext);
  if (!context) {
    throw new Error('useFavorites must be used within a FavoritesProvider');
  }
  return context;
};

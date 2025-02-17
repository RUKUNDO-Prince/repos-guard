import { useState, useEffect } from "react";
import NetInfo from "@react-native-community/netinfo";
import { StorageService } from "../services/storage";

export function useOfflineStorage<T>(key: string, defaultValue: T) {
  const [data, setData] = useState<T>(defaultValue);
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      setIsOnline(!!state.isConnected);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    StorageService.getUserProgress(key).then((stored) => {
      if (stored) setData(stored);
    });
  }, [key]);

  const updateData = async (newData: T) => {
    setData(newData);
    await StorageService.saveUserProgress(key, newData);
  };

  return { data, updateData, isOnline };
}


import { db } from '../db';

class StorageService {
  private directoryHandle: FileSystemDirectoryHandle | null = null;

  // 检查浏览器是否支持物理挂载
  isSupported(): boolean {
    return 'showDirectoryPicker' in window;
  }

  // 挂载物理文件夹
  async mountVault(): Promise<string | null> {
    if (!this.isSupported()) {
      alert("当前浏览器不支持物理磁盘挂载，请使用 Chrome 或 Edge 浏览器。");
      return null;
    }
    try {
      const handle = await (window as any).showDirectoryPicker({
        mode: 'readwrite'
      });
      this.directoryHandle = handle;
      await db.settings.put({ id: 'vault_handle', handle });
      return handle.name;
    } catch (e) {
      console.error("Mount failed:", e);
      return null;
    }
  }

  async getExistingHandle(): Promise<FileSystemDirectoryHandle | null> {
    const record = await db.settings.get('vault_handle');
    if (record && record.handle) {
      this.directoryHandle = record.handle;
      return record.handle;
    }
    return null;
  }

  async verifyPermission(handle: FileSystemDirectoryHandle): Promise<boolean> {
    const options = { mode: 'readwrite' };
    try {
      if ((await (handle as any).queryPermission(options)) === 'granted') {
        return true;
      }
      if ((await (handle as any).requestPermission(options)) === 'granted') {
        return true;
      }
    } catch (e) {
      console.warn("Permission verification failed:", e);
    }
    return false;
  }

  async saveOriginalFile(file: Blob, subPath: string, fileName: string): Promise<boolean> {
    if (!this.directoryHandle) return false;

    try {
      const hasPerm = await this.verifyPermission(this.directoryHandle);
      if (!hasPerm) return false;

      let currentDir = this.directoryHandle;
      const parts = subPath.split('/').filter(Boolean);
      for (const part of parts) {
        currentDir = await currentDir.getDirectoryHandle(part, { create: true });
      }

      const fileHandle = await currentDir.getFileHandle(fileName, { create: true });
      const writable = await (fileHandle as any).createWritable();
      await writable.write(file);
      await writable.close();
      return true;
    } catch (e) {
      console.error("Physical Save Failed:", e);
      return false;
    }
  }

  async compressForPreview(file: File): Promise<Blob> {
    if (!file.type.startsWith('image/')) return file;
    
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 800;
        let width = img.width;
        let height = img.height;

        if (width > height && width > maxDim) {
          height *= maxDim / width; width = maxDim;
        } else if (height > maxDim) {
          width *= maxDim / height; height = maxDim;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);
        canvas.toBlob((blob) => resolve(blob || file), 'image/webp', 0.6);
      };
      img.src = URL.createObjectURL(file);
    });
  }
}

export const storageService = new StorageService();

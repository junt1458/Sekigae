type ExportOperations = {
  requestPermission: () => Promise<boolean>;
  sharingAvailable: () => Promise<boolean>;
  capture: () => Promise<string>;
  createAsset: (uri: string) => Promise<unknown>;
  share: (uri: string) => Promise<unknown>;
  release: (uri: string) => void;
};

export async function writeResultImage(share: boolean, operations: ExportOperations): Promise<void> {
  if (share) {
    if (!(await operations.sharingAvailable())) throw new Error('この端末では共有を利用できません。');
  } else if (!(await operations.requestPermission())) {
    throw new Error('写真への保存が許可されていません。端末の設定をご確認ください。');
  }
  const uri = await operations.capture();
  try {
    if (share) await operations.share(uri);
    else await operations.createAsset(uri);
  } finally {
    operations.release(uri);
  }
}

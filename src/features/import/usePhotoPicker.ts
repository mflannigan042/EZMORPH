import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { nameFromFile } from '@/features/projects/name';

import { checkSize } from './limits';
import { useSharedPhoto } from './ShareIntent';
import { useWebImport } from './webImport';

/**
 * Every way a photo reaches the editor: web drop, paste and file dialog, the phone's library and camera,
 * and a photo shared in from another app. `onPhoto` gets the photo's address, a size warning if it has one, and a name
 * from its file when that says something.
 */
export function usePhotoPicker(
  onPhoto: (uri: string, warning: string | null, name?: string) => Promise<void>,
  onFail: (message: string) => void,
) {
  const web = useWebImport(onPhoto, onFail);
  useSharedPhoto(onPhoto, onFail);

  /** A photo from the phone's library or camera, after checking it isn't too large to edit. */
  const openPicked = async (result: ImagePicker.ImagePickerResult, fromCamera = false) => {
    const asset = !result.canceled ? result.assets?.[0] : undefined;
    if (!asset) return;
    const check = checkSize(asset.width, asset.height);
    if (check.level === 'reject') {
      onFail(check.message);
      return;
    }
    // The camera's file name is made up by the system; the date says more.
    await onPhoto(asset.uri, check.level === 'warn' ? check.message : null, fromCamera ? undefined : nameFromFile(asset.fileName));
  };

  const choose = async () => {
    if (Platform.OS === 'web') return web.choose();
    await openPicked(await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 }));
  };

  const camera = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      onFail('EZMorph needs camera access to take a photo. You can allow it in your phone’s settings.');
      return;
    }
    await openPicked(await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 }), true);
  };

  return { choose, camera, dragging: web.dragging, canCamera: Platform.OS !== 'web' };
}

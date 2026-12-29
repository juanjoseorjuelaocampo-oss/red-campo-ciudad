// expo-nearby-connections 1.1.1 se publicó sin este archivo y Android no arma. Es el mismo de react-native-nitro-modules.
// shortcut: quitar esto cuando una versión nueva ya lo traiga.
import { constants, copyFileSync } from 'node:fs';
const de = new URL('../node_modules/react-native-nitro-modules/android/fix-prefab.gradle', import.meta.url);
const a = new URL('../node_modules/expo-nearby-connections/android/fix-prefab.gradle', import.meta.url);
try { copyFileSync(de, a, constants.COPYFILE_EXCL); } catch (e) { if (e.code !== 'EEXIST') throw e; }

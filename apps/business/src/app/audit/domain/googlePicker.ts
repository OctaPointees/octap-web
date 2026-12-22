/**
 * Google's own folder picker, for the Owner to choose where their Drive copy is saved: a folder in
 * their Drive or a company's shared drive. Picking a folder is what lets OctaP add files to it: the
 * Drive access stays `drive.file`, so OctaP sees nothing else.
 */

import { t } from '@octap/shared/i18n';

const SCRIPT = 'https://apis.google.com/js/api.js';
const FOLDER = 'application/vnd.google-apps.folder';

/** The parts of Google's picker library used here. */
interface PickerView {
  setIncludeFolders(on: boolean): PickerView;
  setSelectFolderEnabled(on: boolean): PickerView;
  setMimeTypes(types: string): PickerView;
  setEnableDrives(on: boolean): PickerView;
}
interface PickerBuilder {
  setOAuthToken(token: string): PickerBuilder;
  setDeveloperKey(key: string): PickerBuilder;
  setAppId(id: string): PickerBuilder;
  setTitle(title: string): PickerBuilder;
  setLocale(locale: string): PickerBuilder;
  addView(view: PickerView): PickerBuilder;
  enableFeature(feature: string): PickerBuilder;
  setCallback(callback: (data: PickerResult) => void): PickerBuilder;
  build(): { setVisible(on: boolean): void };
}
interface PickerResult {
  action: string;
  docs?: { id: string; name?: string }[];
}
interface PickerNamespace {
  DocsView: new (viewId: string) => PickerView;
  PickerBuilder: new () => PickerBuilder;
  ViewId: { FOLDERS: string };
  Feature: { SUPPORT_DRIVES: string };
  Action: { PICKED: string; CANCEL: string };
}
declare global {
  interface Window {
    gapi?: { load(name: string, done: () => void): void };
    google?: { picker?: PickerNamespace };
  }
}

let loading: Promise<PickerNamespace> | null = null;

/** Loads Google's picker once per page. */
function loadPicker(): Promise<PickerNamespace> {
  loading ??= new Promise<PickerNamespace>((resolve, reject) => {
    const ready = () =>
      window.gapi?.load('picker', () => {
        const picker = window.google?.picker;
        if (picker) resolve(picker);
        else reject(new Error(t('audit.driveCopy.pickerDidNotLoad')));
      });
    if (window.gapi) return ready();
    const script = document.createElement('script');
    script.src = SCRIPT;
    script.async = true;
    script.onload = ready;
    script.onerror = () => reject(new Error(t('audit.driveCopy.pickerDidNotLoad')));
    document.head.appendChild(script);
  }).catch((error: unknown) => {
    loading = null;
    throw error;
  });
  return loading;
}

export interface PickerSession {
  accessToken: string;
  apiKey: string;
  appId: string;
}

/**
 * Opens the picker on the folders the account can reach (its own and those shared with it) and its
 * shared drives: Core checks the account may add files to the one picked. Resolves the picked folder's id,
 * or null when the Owner closes it.
 */
export async function pickDriveFolder(
  session: PickerSession,
  options: { title: string; locale: string },
): Promise<string | null> {
  const picker = await loadPicker();
  const myDrive = new picker.DocsView(picker.ViewId.FOLDERS)
    .setIncludeFolders(true)
    .setSelectFolderEnabled(true)
    .setMimeTypes(FOLDER);
  const sharedDrives = new picker.DocsView(picker.ViewId.FOLDERS)
    .setIncludeFolders(true)
    .setSelectFolderEnabled(true)
    .setMimeTypes(FOLDER)
    .setEnableDrives(true);
  return new Promise((resolve) => {
    new picker.PickerBuilder()
      .setOAuthToken(session.accessToken)
      .setDeveloperKey(session.apiKey)
      .setAppId(session.appId)
      .setTitle(options.title)
      .setLocale(options.locale)
      .enableFeature(picker.Feature.SUPPORT_DRIVES)
      .addView(myDrive)
      .addView(sharedDrives)
      .setCallback((data) => {
        if (data.action === picker.Action.PICKED) resolve(data.docs?.[0]?.id ?? null);
        else if (data.action === picker.Action.CANCEL) resolve(null);
      })
      .build()
      .setVisible(true);
  });
}

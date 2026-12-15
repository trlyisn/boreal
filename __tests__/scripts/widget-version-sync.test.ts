import { patchPbxprojVersions } from '../../plugins/withWidgetVersionSync';

describe('patchPbxprojVersions', () => {
  it('syncs hardcoded 1.0 MARKETING_VERSION and CURRENT_PROJECT_VERSION on widget configs', () => {
    const sample = `
\t\tA1 /* Debug */ = {
\t\t\tisa = XCBuildConfiguration;
\t\t\tbuildSettings = {
\t\t\t\tCURRENT_PROJECT_VERSION = 1;
\t\t\t\tINFOPLIST_FILE = BorealWidget/Info.plist;
\t\t\t\tLD_RUNPATH_SEARCH_PATHS = (
\t\t\t\t\t"$(inherited)",
\t\t\t\t\t"@executable_path/Frameworks",
\t\t\t\t);
\t\t\t\tMARKETING_VERSION = "1.0";
\t\t\t\tPRODUCT_BUNDLE_IDENTIFIER = "com.boreal.app.widget";
\t\t\t\tPRODUCT_NAME = "$(TARGET_NAME)";
\t\t\t};
\t\t\tname = Debug;
\t\t};
\t\tB1 /* Release */ = {
\t\t\tisa = XCBuildConfiguration;
\t\t\tbuildSettings = {
\t\t\t\tCURRENT_PROJECT_VERSION = 1;
\t\t\t\tMARKETING_VERSION = 1.0;
\t\t\t\tPRODUCT_BUNDLE_IDENTIFIER = com.boreal.app.widget;
\t\t\t};
\t\t\tname = Release;
\t\t};
`;

    const patched = patchPbxprojVersions(sample, '1.2.3', '42');
    expect(patched).not.toMatch(/MARKETING_VERSION\s*=\s*"?1\.0"?;/);
    expect(patched.match(/MARKETING_VERSION = 1\.2\.3;/g)).toHaveLength(2);
    expect(patched.match(/CURRENT_PROJECT_VERSION = 42;/g)).toHaveLength(2);
  });

  it('inserts missing version keys into widget buildSettings blocks', () => {
    const minimal = `
\t\tC1 /* Release */ = {
\t\t\tbuildSettings = {
\t\t\t\tPRODUCT_BUNDLE_IDENTIFIER = com.boreal.app.widget;
\t\t\t};
\t\t};
`;
    const patched = patchPbxprojVersions(minimal, '2.0.0', '9');
    expect(patched).toContain('MARKETING_VERSION = 2.0.0;');
    expect(patched).toContain('CURRENT_PROJECT_VERSION = 9;');
  });
});

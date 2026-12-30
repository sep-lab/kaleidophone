// The frozen-piece contract: every shipped piece builds, from its synthetic twin, into exactly the page
// its release shipped, byte for byte, as the gallery and the release zip ship it (titled "TITLE — artist":
// tools/build.mjs retitle). The artist site vendors those pages by sha256 and refuses drift, so lib work,
// a build change or a font bump that moves one byte of a frozen page breaks a published contract; this
// fails first. Golden frames (tools/golden.mjs) hold what the pages draw; this holds the pages and what
// they are built from. The template is versioned, not frozen: it grows with the lib.
//
// A frozen page changes only for a real bug, fixed with a measured before/after (AGENTS.md): then its new
// sha256 goes in FROZEN with the release that ships it, and the PR says why.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { CANVAS } from './helpers.mjs';

// The contract is about this repository's pieces: KALEIDOPHONE_PIECES (private pieces) must not stand in
// for them, and the tools read it when they load.
delete process.env.KALEIDOPHONE_PIECES;
const { releasePage, frozenPieces, parseGolden, parseThumbs, isScene, GOLDEN, FRAMES, COVERS } = await import('../tools/golden.mjs');
const { loadPiece } = await import('../tools/lib/common.mjs');
const { synthesize } = await import('../tools/synth.mjs');

const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kp-contract-'));
const RELEASE_ZIP = 'gh release download v0.4.0 -R sep-lab/kaleidophone -p \'kaleidophone-pieces-0.4.0.zip\'';

// Each frozen piece's page as its release shipped it: the size and sha256 of <piece>.html in
// kaleidophone-pieces-<release>.zip on that GitHub release (the same bytes the artist site vendors).
const FROZEN = {
  'hamechi-manzor-dare': { release: '0.4.0', bytes: 241040, sha256: 'b60aa672468aed4529fd2c91480083b4f8dd52431e6edcc8fd5df5aaa65d723b' },
  minus: { release: '0.4.0', bytes: 49008, sha256: 'f707602f55c60c07b091f08e3db473ed85f510f01fefe57872b59059cb143b94' },
  'same-as-you': { release: '0.4.0', bytes: 116311, sha256: 'af5900ac1527b2e4262bc73f5d97978a813394cb4d7b71668313f80a6d194faf' },
  'should-i': { release: '0.4.0', bytes: 245036, sha256: '65a8204150efd1a4584730681c289c3aa2fa9ced39343fe58c28a48b1ef1a727' },
  // ---- W1 (v0.5.0): Setareh (lane L3) and STORM (lane L4) land frozen, and each adds its line HERE, the
  // page after the scrub, built from its twin and retitled:
  //   node -e "import('./tools/golden.mjs').then(g => console.log(g.releasePage('<id>', '/tmp/<id>.html')))"
  //   '<id>': { release: '0.5.0', bytes: <bytes>, sha256: '<sha256>' },
  // and, in the same PR: its twin in TWINS below, "libVersion": "0.4.0" in its piece.json (the lib it was
  // built with), and its golden frames (the golden-update job: canvas/README.md, "Frozen pieces").
  setareh: { release: '0.5.0', bytes: 186304, sha256: '293c0bf5f1ea171414ee914d5d8fb24fc996c94fe1f2a0ffdae029afa434a498' },
  // AUTUMN LEAF: the page as shipped but for two comments that named a real city (scrubbed), built from its twin
  'autumn-leaf': { release: '0.5.0', bytes: 222563, sha256: 'b111a1e6f9e1ff57d3ebcd218e1c1a18bfc7bab2e3328f6a9b705767807b00b8' },
  // ---- end of the W1 additions
  // ---- S(EP) (v0.6.0): scene pieces, frozen as ported to a score clock and an invented song
  'emrooz-pad': { release: '0.6.0', bytes: 243027, sha256: 'b596e81f8f661828a8920fd75e3cd644b7e0714d9cf9a8ac4ef0cb4624e97cbd' },
  'naboodam-salt': { release: '0.6.0', bytes: 203879, sha256: 'f7b4b781960955c03d4d77c5a0625d9830f4459291e87762e56e87e860210523' },
  'farda-carpet': { release: '0.6.0', bytes: 194236, sha256: '11a0cfa6c8582d9deaecdda1b4b91f544cd13a5d5c9da5db4ef3e1db67176b8c' },
  'shayad-dots': { release: '0.6.0', bytes: 305257, sha256: '4c6e4b659e50ebbff9050aa600a30de9a29f2ee3e16e96bce3c735c9bf7d1b39' },
  'nabasham-bulbs': { release: '0.6.0', bytes: 192633, sha256: 'fd6ba7004f73cc396c2664e82f43888478a8c0d62221731d9d123e28afcd13be' },
  'sep-mix': { release: '0.6.0', bytes: 791589, sha256: '16ca465440dc52dc98d10869bf9a90a9957d9df86dc67e275ff1093eea706b99' },
  // ---- end of S(EP)
  // PAKHSH (v0.7.0): the sixth song of S(EP), and the first piece that listens
  'pakhsh-seeds': { release: '0.7.0', bytes: 239432, sha256: '1325073641d41584796157b7dce2f2dda5314c2c4b08352d3317dded684b588d' },
};

// Each frozen piece's twin: its synthetic.json as committed, and the pack tools/synth.mjs makes from it
// (as JSON, the way synthFor writes it). The pages bake from the pack (SHOULD I ?'s stutter windows) and
// every golden frame is drawn from it, so a generator change that moves a twin moves what they all see.
const TWINS = {
  'hamechi-manzor-dare': { spec: '076fc84c0cedbdabc205f9f4bb776a608fc1f28ce90991533fb3ce959430c352', pack: '06c2e4f33a314328026c26290b8af2c62ced272a2af8eead377a5a5e0c44ea44' },
  minus: { spec: '7aa0ca89b97fde1b0e4bd3394f9c742acb4290f769e1fb3a555bb97083e0c655', pack: 'c0c393e42634089802a115ae957b537dcfa8ba2ad71181089000d92cf13041dc' },
  'same-as-you': { spec: '9a58e241d90893b346a383097a265822c3ab57e10ea9dd69b68578a81a5d9d2c', pack: '24029df7e0b21ef6ebc8919738545442cdf5a8b65d170796a1bed333e562d843' },
  'should-i': { spec: '6f131dca27b81f13d90e988ba59835b15d9c337aca966de72933f3a0203edb07', pack: 'c573da10cc4ed0f16cc4dd2c2da3b687a2f2eb0efc54bd285733b97b95b4a7bd' },
  setareh: { spec: '53072f50e10bdf61264325dfa2c0fcec1144416f318fbb5faae21fcabbed5b9f', pack: '93ab66bc277e7eed7393d1d7ff3832b397c4ce44ea98374739c1d8614d59fe72' },
  'autumn-leaf': { spec: 'fad1d86ba7f08a9ad4fb658c1e96fcf36f4aef9411e89b5dd08b9bc224016379', pack: '25548dda02bb6265103c5b996805ae28a8f90714da7331d7bfd98d79da6fa257' },
  // ---- W1: Setareh's (L3) and STORM's (L4) twins go here, in the same form
  // ---- S(EP) (v0.6.0): scene pieces, frozen as ported to a score clock and an invented song
  'emrooz-pad': { spec: 'd29bf3f146c6832e96a3b8f243df4441e0c30fa0055ca02e8a36c656e3b8c9b9', pack: '00c79dd965c61a9f9fa7f445a6be77fc8934512ee742bb88a8211805191bf352' },
  'naboodam-salt': { spec: 'cf9f777f894766d492c99da86deb09a5ec6334459b575ee3196b3800ef02190b', pack: 'cc2d5e43b6286810b6fe2310dedfdd3e83fcc3a58e851dd2c6895804071c400c' },
  'farda-carpet': { spec: 'c648681223f8977882af60e5d797d1dffbdb98cb17cf86ac4a368581b6e1dd6b', pack: '5ca92705ac144029ed1deae4ea6a85f0330b1c671d9947ee617eb52d0504b0b7' },
  'shayad-dots': { spec: '5d4c8d5df925cee55f382b91468fbab209d6221422759945b17a725b93b3abcd', pack: 'cb4cf0f262be5db35278ae2a34f75883914c821a62de6433a029ec9aa566f53d' },
  'nabasham-bulbs': { spec: '83629ffbfb123a4f76a8d396b4c10b1b7d4129967ece8d4c35a4defa46934bbb', pack: '85f766906086932be4d4c482178fff3795d31405fcc832b8ddbcc0f0990fa603' },
  'sep-mix': { spec: 'cb2de31fc497e4becdd8a5b842f23f23deec8e93de276986432254131c137eba', pack: 'b167c5aab254c95c579e902f28f49c444ab208457a44f34b84409a30d0ecbd5d' },
  // ---- end of S(EP)
  'pakhsh-seeds': { spec: 'c8a4c6941366fa4125548613dc4a24ef2a997e9f24ab811e8d3159cd9dd1ed95', pack: '30c1aae12998e687431631d3b340084e9082d95da39d594573e554c9456f9a2b' },
};

// The pinned lib (tools/build.mjs, "the lib pin"): byte copies of the lib as a release had it. A version
// folder is written once and never edited; a piece that pins it builds as that release built it.
const PINNED = {
  '0.4.0': {
    'core.js': 'c24b06d7f537cdd8d5a1a0d4c7c45f917ea2e5db113bc9138ad43a0ea48cd145',
    'live.js': '8a688afcd811b4848f76f3f713b1c6b6ee8971998c75258365976e1ca874a3bc',
    // added with AUTUMN LEAF (v0.5.0): v0.4.0's own ink.js and rig.js, byte for byte (git show v0.4.0:canvas/lib/...),
    // which that piece shipped built on -- the folder gained files; none it had changed
    'ink.js': '3e0cf567df2588b49eefebd234c8d02a77307972b820bb1873b506979e02fd03',
    'rig.js': '93d1642a265a7d4a01109a736a76258468d5c49c1b504f6edafb50e677de96fe',
  },
  '0.6.0': {
    // a scene piece's whole lib: the stage and what it stands on
    'core.js': 'c24b06d7f537cdd8d5a1a0d4c7c45f917ea2e5db113bc9138ad43a0ea48cd145',
    'scene.js': 'daf86f6df5e24639beaa3f75400b0e38be21363b1e9e8f31db2114a26cb84eae',
  },
  '0.7.0': {
    // a scene piece that draws hairs, writes words and listens
    'core.js': 'c24b06d7f537cdd8d5a1a0d4c7c45f917ea2e5db113bc9138ad43a0ea48cd145',
    'scene.js': 'fc004d7c19cf03a7f8c796a421532b36739f7a8ca55e72c2ff4b2f3ad93b868d',
    'chip.js': 'aff90c90befa1cf8aa29a39d33a6f5dfdafb9e9f36a6ed8b22d15ed0fd87d80c',
    'hairs.js': '6a395747e7f838f56d65bb64ee768ec54a3b2856242d0c7fb43ba15e142603ed',
    'letters.js': '7074cef979a5dda38223149662273e89110be3f0169533b866d805ac1c731c05',
    'listen.js': '6801a06d33328b1ddcba826634b96582cf069b39bc542d8c197fdceb7109e79f',
  },
};

for (const [id, want] of Object.entries(FROZEN)) {
  test(`${id}: builds into the page v${want.release} shipped, byte for byte`, () => {
    const got = releasePage(id, path.join(tmp, `${id}.html`));
    assert.ok(got.bytes === want.bytes && got.sha256 === want.sha256,
      `${id} now builds into ${got.bytes} B (sha256 ${got.sha256}); v${want.release} shipped ${want.bytes} B (sha256 ${want.sha256}). ` +
      'Something moved a frozen page: its src/, template.html or piece.json ("lib", "libVersion", "fonts", "bake"), a font package, ' +
      `tools/build.mjs, or its twin. Compare: ${RELEASE_ZIP}, then diff its ${id}.html against ${got.file}`);
  });
}

test('every piece is frozen, with its page\'s sha256 above, or a template', () => {
  const frozen = frozenPieces();
  const missing = frozen.filter(id => !FROZEN[id]), gone = Object.keys(FROZEN).filter(id => !frozen.includes(id));
  assert.deepEqual(missing, [], `${missing.join(', ')}: a shipped piece is frozen, so it needs its page's sha256 in FROZEN (the marked spot in this file) -- or, if it is a template, "gallery": {"role": "template"}`);
  assert.deepEqual(gone, [], `${gone.join(', ')}: frozen here, but no longer a piece (or now a template) in canvas/pieces`);
});

for (const [id, want] of Object.entries(TWINS)) {
  test(`${id}: its twin is unchanged, as committed and as tools/synth.mjs makes it`, () => {
    const raw = fs.readFileSync(path.join(CANVAS, 'pieces', id, 'synthetic.json'));
    assert.equal(sha256(raw), want.spec, `pieces/${id}/synthetic.json changed: a frozen piece's twin is what its page bakes and its golden frames are drawn from`);
    assert.equal(sha256(JSON.stringify(synthesize(JSON.parse(raw)))), want.pack,
      `the pack tools/synth.mjs makes from ${id}'s twin changed: a generator change must leave every frozen twin as it was (add what's new behind a key their specs don't set)`);
  });
}

test('every frozen piece has a twin pinned above', () => {
  assert.deepEqual(Object.keys(FROZEN).filter(id => !TWINS[id]), [], 'add the twin\'s two hashes to TWINS');
});

for (const id of Object.keys(FROZEN)) {
  test(`${id}: its golden frames were drawn from this page, ${FRAMES} frames and ${COVERS} covers`, () => {
    // a scene piece's stills are kept as thumbs, from any machine: no graphics chip draws another's exact pixels
    const scene = isScene(loadPiece(id).spec), file = path.join(GOLDEN, `${id}.${scene ? 'thumbs' : 'sha256'}`);
    if (scene) {
      assert.ok(fs.existsSync(file), `no test/golden/${id}.thumbs: node tools/golden.mjs --update ${id} writes them`);
      const g = parseThumbs(id, fs.readFileSync(file, 'utf8'));
      assert.equal(g.html, FROZEN[id].sha256, `test/golden/${id}.thumbs was drawn from another page than the one ${id} ships: node tools/golden.mjs --update ${id}`);
      assert.deepEqual([g.stills.filter(s => !s.cover).length, g.stills.filter(s => s.cover).length], [FRAMES, COVERS], 'frames and covers');
      return;
    }
    assert.ok(fs.existsSync(file), `no test/golden/${id}.sha256: run the golden-update job (Actions -> CI -> Run workflow, golden_update) and commit what it uploads`);
    const g = parseGolden(id, fs.readFileSync(file, 'utf8'));
    assert.equal(g.html, FROZEN[id].sha256, `test/golden/${id}.sha256 was drawn from another page than the one ${id} ships: regenerate it with the golden-update job`);
    assert.equal(g.stills.filter(s => !s.cover).length, FRAMES, 'frames');
    assert.equal(g.stills.filter(s => s.cover).length, COVERS, 'covers');
    assert.match(g.env, /^linux-x64 \| /, 'recorded on Linux CI: nowhere else can check them');
  });
}

test('the pinned lib is byte for byte what each release had, and nothing else is pinned', () => {
  const dir = path.join(CANVAS, 'lib', 'versions');
  const versions = fs.readdirSync(dir).filter(v => fs.statSync(path.join(dir, v)).isDirectory()).sort();
  assert.deepEqual(versions, Object.keys(PINNED).sort(), 'a version folder in canvas/lib/versions without its hashes here (or the reverse)');
  for (const [v, files] of Object.entries(PINNED)) {
    const have = fs.readdirSync(path.join(dir, v)).filter(f => f.endsWith('.js')).sort();
    assert.deepEqual(have, Object.keys(files).sort(), `canvas/lib/versions/${v}/`);
    for (const [f, h] of Object.entries(files)) {
      assert.equal(sha256(fs.readFileSync(path.join(dir, v, f))), h, `canvas/lib/versions/${v}/${f} changed: a pinned lib is never edited (fix the lib in canvas/lib/)`);
    }
  }
});

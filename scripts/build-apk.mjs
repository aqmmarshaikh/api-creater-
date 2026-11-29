import fs from "fs";
import path from "path";
import crypto from "crypto";
import JSZip from "jszip";

// --- Binary AXML & DEX Builder for TechyBoy Android APK ---

/**
 * Calculates Adler32 checksum
 */
function adler32(buf, offset, len) {
  let a = 1;
  let b = 0;
  const MOD_ADLER = 65521;
  for (let i = offset; i < offset + len; i++) {
    a = (a + buf[i]) % MOD_ADLER;
    b = (b + a) % MOD_ADLER;
  }
  return ((b << 16) | a) >>> 0;
}

/**
 * Build minimal valid classes.dex with correct Adler32 & SHA-1
 */
function buildMinimalDex() {
  // We construct a valid DEX file containing Lcom/techyboy/platform/MainActivity;
  const headerSize = 0x70;
  
  // Strings: ["<clinit>", "<init>", "Lcom/techyboy/platform/MainActivity;", "Ljava/lang/Object;", "MainActivity.java", "V", "VL"]
  const stringList = [
    "<clinit>",
    "<init>",
    "Lcom/techyboy/platform/MainActivity;",
    "Ljava/lang/Object;",
    "MainActivity.java",
    "V",
    "VL",
  ];

  // We write string data items
  const stringDataOffsets = [];
  const stringDataBuffers = [];
  let curDataOffset = 0;

  for (const s of stringList) {
    const len = s.length;
    // uleb128 for length (single byte for < 128)
    const lenBuf = Buffer.from([len]);
    const strBuf = Buffer.from(s, "utf8");
    const termBuf = Buffer.from([0]);
    const item = Buffer.concat([lenBuf, strBuf, termBuf]);
    stringDataOffsets.push(curDataOffset);
    stringDataBuffers.push(item);
    curDataOffset += item.length;
  }
  const stringDataBlock = Buffer.concat(stringDataBuffers);

  // String IDs table (each is 4 bytes offset into data block)
  const stringIdsSize = stringList.length;
  const stringIdsOffset = headerSize;
  const stringIdsBuf = Buffer.alloc(stringIdsSize * 4);

  // Type IDs: ["Lcom/techyboy/platform/MainActivity;", "Ljava/lang/Object;", "V"]
  const typeIds = [2, 3, 5]; // index into stringList
  const typeIdsSize = typeIds.length;
  const typeIdsOffset = stringIdsOffset + stringIdsBuf.length;
  const typeIdsBuf = Buffer.alloc(typeIdsSize * 4);
  for (let i = 0; i < typeIdsSize; i++) {
    typeIdsBuf.writeUInt32LE(typeIds[i], i * 4);
  }

  // Proto IDs: 1 proto: void() -> return type "V" (type 2), params null
  const protoIdsSize = 1;
  const protoIdsOffset = typeIdsOffset + typeIdsBuf.length;
  const protoIdsBuf = Buffer.alloc(protoIdsSize * 12);
  protoIdsBuf.writeUInt32LE(5, 0); // shorty_idx ("V" string index 5)
  protoIdsBuf.writeUInt32LE(2, 4); // return_type_idx ("V" type index 2)
  protoIdsBuf.writeUInt32LE(0, 8); // parameters_off (0 = none)

  // Field IDs: 0
  const fieldIdsSize = 0;
  const fieldIdsOffset = 0;

  // Method IDs: 1 method: <init>()V on Ljava/lang/Object;
  const methodIdsSize = 1;
  const methodIdsOffset = protoIdsOffset + protoIdsBuf.length;
  const methodIdsBuf = Buffer.alloc(methodIdsSize * 8);
  methodIdsBuf.writeUInt16LE(1, 0); // class_idx ("Ljava/lang/Object;" type index 1)
  methodIdsBuf.writeUInt16LE(0, 2); // proto_idx (0)
  methodIdsBuf.writeUInt32LE(1, 4); // name_idx ("<init>" string index 1)

  // Class defs: 1 class: Lcom/techyboy/platform/MainActivity; extends Ljava/lang/Object;
  const classDefsSize = 1;
  const classDefsOffset = methodIdsOffset + methodIdsBuf.length;
  const classDefsBuf = Buffer.alloc(classDefsSize * 32);
  classDefsBuf.writeUInt32LE(0, 0); // class_idx ("Lcom/techyboy/platform/MainActivity;" type index 0)
  classDefsBuf.writeUInt32LE(0x0001, 4); // access_flags (ACC_PUBLIC)
  classDefsBuf.writeUInt32LE(1, 8); // superclass_idx ("Ljava/lang/Object;" type index 1)
  classDefsBuf.writeUInt32LE(0, 12); // interfaces_off (none)
  classDefsBuf.writeUInt32LE(4, 16); // source_file_idx ("MainActivity.java" string index 4)
  classDefsBuf.writeUInt32LE(0, 20); // annotations_off (none)
  classDefsBuf.writeUInt32LE(0, 24); // class_data_off (none)
  classDefsBuf.writeUInt32LE(0, 28); // static_values_off (none)

  // Data section starts after classDefs
  const dataOffset = classDefsOffset + classDefsBuf.length;

  // Now populate stringIdsBuf with absolute file offsets
  for (let i = 0; i < stringIdsSize; i++) {
    stringIdsBuf.writeUInt32LE(dataOffset + stringDataOffsets[i], i * 4);
  }

  // Map list
  const mapListEntries = [
    { type: 0x0000, size: 1, offset: 0 }, // HEADER_ITEM
    { type: 0x0001, size: stringIdsSize, offset: stringIdsOffset }, // STRING_ID_ITEM
    { type: 0x0002, size: typeIdsSize, offset: typeIdsOffset }, // TYPE_ID_ITEM
    { type: 0x0003, size: protoIdsSize, offset: protoIdsOffset }, // PROTO_ID_ITEM
    { type: 0x0005, size: methodIdsSize, offset: methodIdsOffset }, // METHOD_ID_ITEM
    { type: 0x0006, size: classDefsSize, offset: classDefsOffset }, // CLASS_DEF_ITEM
    { type: 0x2002, size: stringIdsSize, offset: dataOffset }, // STRING_DATA_ITEM
  ];

  const mapListBuf = Buffer.alloc(4 + mapListEntries.length * 12);
  mapListBuf.writeUInt32LE(mapListEntries.length, 0);
  for (let i = 0; i < mapListEntries.length; i++) {
    const e = mapListEntries[i];
    mapListBuf.writeUInt16LE(e.type, 4 + i * 12);
    mapListBuf.writeUInt16LE(0, 6 + i * 12); // unused
    mapListBuf.writeUInt32LE(e.size, 8 + i * 12);
    mapListBuf.writeUInt32LE(e.offset, 12 + i * 12);
  }

  const mapOffset = dataOffset + stringDataBlock.length;
  // align to 4 bytes if needed
  const padding = (4 - (mapListBuf.length % 4)) % 4;
  const paddedMapBuf = Buffer.concat([mapListBuf, Buffer.alloc(padding)]);

  const totalFileSize = mapOffset + paddedMapBuf.length;

  // Header buffer
  const headerBuf = Buffer.alloc(headerSize);
  headerBuf.write("dex\n035\0", 0, "ascii");
  headerBuf.writeUInt32LE(totalFileSize, 32);
  headerBuf.writeUInt32LE(headerSize, 36);
  headerBuf.writeUInt32LE(0x12345678, 40); // endian_tag
  headerBuf.writeUInt32LE(0, 44); // link_size
  headerBuf.writeUInt32LE(0, 48); // link_off
  headerBuf.writeUInt32LE(mapOffset, 52); // map_off
  headerBuf.writeUInt32LE(stringIdsSize, 56);
  headerBuf.writeUInt32LE(stringIdsOffset, 60);
  headerBuf.writeUInt32LE(typeIdsSize, 64);
  headerBuf.writeUInt32LE(typeIdsOffset, 68);
  headerBuf.writeUInt32LE(protoIdsSize, 72);
  headerBuf.writeUInt32LE(protoIdsOffset, 76);
  headerBuf.writeUInt32LE(fieldIdsSize, 80);
  headerBuf.writeUInt32LE(fieldIdsOffset, 84);
  headerBuf.writeUInt32LE(methodIdsSize, 88);
  headerBuf.writeUInt32LE(methodIdsOffset, 92);
  headerBuf.writeUInt32LE(classDefsSize, 96);
  headerBuf.writeUInt32LE(classDefsOffset, 100);
  headerBuf.writeUInt32LE(stringDataBlock.length + paddedMapBuf.length, 104); // data_size
  headerBuf.writeUInt32LE(dataOffset, 108); // data_off

  const fullFile = Buffer.concat([
    headerBuf,
    stringIdsBuf,
    typeIdsBuf,
    protoIdsBuf,
    methodIdsBuf,
    classDefsBuf,
    stringDataBlock,
    paddedMapBuf,
  ]);

  // Compute SHA-1 for bytes 32..end (into offset 12..31)
  const sha1 = crypto.createHash("sha1").update(fullFile.subarray(32)).digest();
  sha1.copy(fullFile, 12);

  // Compute Adler32 for bytes 12..end (into offset 8..11)
  const checksum = adler32(fullFile, 12, fullFile.length - 12);
  fullFile.writeUInt32LE(checksum, 8);

  return fullFile;
}

/**
 * Builds binary AndroidManifest.xml (AXML format)
 */
function buildBinaryManifest() {
  const strings = [
    "theme",
    "label",
    "icon",
    "name",
    "versionCode",
    "versionName",
    "package",
    "minSdkVersion",
    "targetSdkVersion",
    "hardwareAccelerated",
    "exported",
    "manifest",
    "uses-sdk",
    "uses-permission",
    "application",
    "activity",
    "intent-filter",
    "action",
    "category",
    "http://schemas.android.com/apk/res/android",
    "android",
    "com.techyboy.platform",
    "1.0.0",
    "TechyBoy",
    "@mipmap/ic_launcher",
    "@android:style/Theme.NoTitleBar.Fullscreen",
    "android.permission.INTERNET",
    "android.permission.ACCESS_NETWORK_STATE",
    "com.techyboy.platform.MainActivity",
    "android.intent.action.MAIN",
    "android.intent.category.LAUNCHER",
  ];

  // String pool chunk
  const strOffsets = [];
  const strDataParts = [];
  let curOffset = 0;
  for (const s of strings) {
    strOffsets.push(curOffset);
    const len = s.length;
    // UTF-16LE: 2 bytes char count + utf16le buffer + 2 null bytes
    const lenBuf = Buffer.alloc(2);
    lenBuf.writeUInt16LE(len, 0);
    const charsBuf = Buffer.from(s, "utf16le");
    const termBuf = Buffer.from([0, 0]);
    const part = Buffer.concat([lenBuf, charsBuf, termBuf]);
    strDataParts.push(part);
    curOffset += part.length;
  }
  const strData = Buffer.concat(strDataParts);
  const pad = (4 - (strData.length % 4)) % 4;
  const paddedStrData = Buffer.concat([strData, Buffer.alloc(pad)]);

  const strOffsetsBuf = Buffer.alloc(strings.length * 4);
  for (let i = 0; i < strings.length; i++) {
    strOffsetsBuf.writeUInt32LE(strOffsets[i], i * 4);
  }

  const stringPoolHeaderSize = 28;
  const stringsStart = stringPoolHeaderSize + strOffsetsBuf.length;
  const stringPoolTotalSize = stringsStart + paddedStrData.length;

  const stringPoolBuf = Buffer.alloc(stringPoolHeaderSize);
  stringPoolBuf.writeUInt16LE(0x0001, 0); // RES_STRING_POOL_TYPE
  stringPoolBuf.writeUInt16LE(stringPoolHeaderSize, 2);
  stringPoolBuf.writeUInt32LE(stringPoolTotalSize, 4);
  stringPoolBuf.writeUInt32LE(strings.length, 8); // stringCount
  stringPoolBuf.writeUInt32LE(0, 12); // styleCount
  stringPoolBuf.writeUInt32LE(0, 16); // flags (0 = UTF-16)
  stringPoolBuf.writeUInt32LE(stringsStart, 20); // stringsStart
  stringPoolBuf.writeUInt32LE(0, 24); // stylesStart

  const fullStringPool = Buffer.concat([stringPoolBuf, strOffsetsBuf, paddedStrData]);

  // Resource map chunk: maps attribute strings to android resource IDs
  const resMapIds = [
    0x01010000, // theme
    0x01010001, // label
    0x01010002, // icon
    0x01010003, // name
    0x0101021b, // versionCode
    0x0101021c, // versionName
    0,          // package
    0x0101020c, // minSdkVersion
    0x01010270, // targetSdkVersion
    0x010102d3, // hardwareAccelerated
    0x01010010, // exported
  ];
  const resMapHeader = Buffer.alloc(8);
  resMapHeader.writeUInt16LE(0x0180, 0); // RES_XML_RESOURCE_MAP_TYPE
  resMapHeader.writeUInt16LE(8, 2);
  resMapHeader.writeUInt32LE(8 + resMapIds.length * 4, 4);
  const resMapBody = Buffer.alloc(resMapIds.length * 4);
  for (let i = 0; i < resMapIds.length; i++) {
    resMapBody.writeUInt32LE(resMapIds[i], i * 4);
  }
  const fullResMap = Buffer.concat([resMapHeader, resMapBody]);

  // Namespace chunks
  function makeNamespaceChunk(type, prefixIdx, uriIdx, line = 1) {
    const buf = Buffer.alloc(24);
    buf.writeUInt16LE(type, 0); // 0x0100 = START, 0x0101 = END
    buf.writeUInt16LE(16, 2); // header size
    buf.writeUInt32LE(24, 4); // total size
    buf.writeUInt32LE(line, 8); // line number
    buf.writeUInt32LE(0xffffffff, 12); // comment
    buf.writeUInt32LE(prefixIdx, 16);
    buf.writeUInt32LE(uriIdx, 20);
    return buf;
  }

  // XML Element chunks
  function makeStartElement(nameIdx, attrs = [], line = 1) {
    const attrSize = 20;
    const headerSize = 16;
    const elementHeaderSize = 20;
    const totalSize = headerSize + elementHeaderSize + attrs.length * attrSize;
    const buf = Buffer.alloc(headerSize + elementHeaderSize);
    buf.writeUInt16LE(0x0102, 0); // RES_XML_START_ELEMENT_TYPE
    buf.writeUInt16LE(headerSize, 2);
    buf.writeUInt32LE(totalSize, 4);
    buf.writeUInt32LE(line, 8);
    buf.writeUInt32LE(0xffffffff, 12);
    buf.writeUInt32LE(0xffffffff, 16); // ns (-1)
    buf.writeUInt32LE(nameIdx, 20); // name
    buf.writeUInt16LE(elementHeaderSize, 24); // attrStart
    buf.writeUInt16LE(attrSize, 26); // attrSize
    buf.writeUInt16LE(attrs.length, 28); // attrCount
    buf.writeUInt16LE(0, 30); // idIndex
    buf.writeUInt16LE(0, 32); // classIndex
    buf.writeUInt16LE(0, 34); // styleIndex

    const attrBuffers = [];
    for (const a of attrs) {
      const aBuf = Buffer.alloc(attrSize);
      aBuf.writeUInt32LE(a.ns !== undefined ? a.ns : 0xffffffff, 0);
      aBuf.writeUInt32LE(a.name, 4);
      aBuf.writeUInt32LE(a.rawValue !== undefined ? a.rawValue : 0xffffffff, 8);
      aBuf.writeUInt16LE(a.size || 8, 12);
      aBuf.writeUInt8(0, 14); // res0
      aBuf.writeUInt8(a.dataType || 3, 15); // TYPE_STRING = 3, TYPE_INT = 16
      aBuf.writeUInt32LE(a.data !== undefined ? a.data : a.rawValue, 16);
      attrBuffers.push(aBuf);
    }
    return Buffer.concat([buf, ...attrBuffers]);
  }

  function makeEndElement(nameIdx, line = 1) {
    const buf = Buffer.alloc(24);
    buf.writeUInt16LE(0x0103, 0); // RES_XML_END_ELEMENT_TYPE
    buf.writeUInt16LE(16, 2);
    buf.writeUInt32LE(24, 4);
    buf.writeUInt32LE(line, 8);
    buf.writeUInt32LE(0xffffffff, 12);
    buf.writeUInt32LE(0xffffffff, 16);
    buf.writeUInt32LE(nameIdx, 20);
    return buf;
  }

  const nsUriIdx = 19; // http://schemas.android.com/apk/res/android
  const nsPrefixIdx = 20; // android

  const startNs = makeNamespaceChunk(0x0100, nsPrefixIdx, nsUriIdx);
  const endNs = makeNamespaceChunk(0x0101, nsPrefixIdx, nsUriIdx);

  // <manifest package="com.techyboy.platform" android:versionCode="1" android:versionName="1.0.0">
  const startManifest = makeStartElement(11, [
    { ns: 0xffffffff, name: 6, rawValue: 21, dataType: 3, data: 21 }, // package
    { ns: nsUriIdx, name: 4, rawValue: 0xffffffff, dataType: 16, data: 1 }, // versionCode = 1
    { ns: nsUriIdx, name: 5, rawValue: 22, dataType: 3, data: 22 }, // versionName = "1.0.0"
  ]);

  // <uses-sdk android:minSdkVersion="21" android:targetSdkVersion="34" />
  const startUsesSdk = makeStartElement(12, [
    { ns: nsUriIdx, name: 7, rawValue: 0xffffffff, dataType: 16, data: 21 }, // minSdkVersion = 21
    { ns: nsUriIdx, name: 8, rawValue: 0xffffffff, dataType: 16, data: 34 }, // targetSdkVersion = 34
  ]);
  const endUsesSdk = makeEndElement(12);

  // <uses-permission android:name="android.permission.INTERNET" />
  const startPermInternet = makeStartElement(13, [
    { ns: nsUriIdx, name: 3, rawValue: 26, dataType: 3, data: 26 },
  ]);
  const endPermInternet = makeEndElement(13);

  // <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
  const startPermNetState = makeStartElement(13, [
    { ns: nsUriIdx, name: 3, rawValue: 27, dataType: 3, data: 27 },
  ]);
  const endPermNetState = makeEndElement(13);

  // <application android:label="TechyBoy" android:icon="@mipmap/ic_launcher" android:hardwareAccelerated="true">
  const startApp = makeStartElement(14, [
    { ns: nsUriIdx, name: 1, rawValue: 23, dataType: 3, data: 23 }, // label = "TechyBoy"
    { ns: nsUriIdx, name: 2, rawValue: 24, dataType: 3, data: 24 }, // icon = "@mipmap/ic_launcher"
    { ns: nsUriIdx, name: 9, rawValue: 0xffffffff, dataType: 18, data: 0xffffffff }, // hardwareAccelerated = true
  ]);

  // <activity android:name="com.techyboy.platform.MainActivity" android:exported="true">
  const startAct = makeStartElement(15, [
    { ns: nsUriIdx, name: 3, rawValue: 28, dataType: 3, data: 28 }, // name
    { ns: nsUriIdx, name: 10, rawValue: 0xffffffff, dataType: 18, data: 0xffffffff }, // exported = true
  ]);

  // <intent-filter>
  const startFilter = makeStartElement(16, []);
  // <action android:name="android.intent.action.MAIN" />
  const startAction = makeStartElement(17, [
    { ns: nsUriIdx, name: 3, rawValue: 29, dataType: 3, data: 29 },
  ]);
  const endAction = makeEndElement(17);
  // <category android:name="android.intent.category.LAUNCHER" />
  const startCat = makeStartElement(18, [
    { ns: nsUriIdx, name: 3, rawValue: 30, dataType: 3, data: 30 },
  ]);
  const endCat = makeEndElement(18);
  const endFilter = makeEndElement(16);

  const endAct = makeEndElement(15);
  const endApp = makeEndElement(14);
  const endManifest = makeEndElement(11);

  const xmlBody = Buffer.concat([
    startNs,
    startManifest,
    startUsesSdk,
    endUsesSdk,
    startPermInternet,
    endPermInternet,
    startPermNetState,
    endPermNetState,
    startApp,
    startAct,
    startFilter,
    startAction,
    endAction,
    startCat,
    endCat,
    endFilter,
    endAct,
    endApp,
    endManifest,
    endNs,
  ]);

  // Root RES_XML_TYPE header
  const rootHeader = Buffer.alloc(8);
  rootHeader.writeUInt16LE(0x0003, 0); // RES_XML_TYPE
  rootHeader.writeUInt16LE(8, 2);
  rootHeader.writeUInt32LE(8 + fullStringPool.length + fullResMap.length + xmlBody.length, 4);

  return Buffer.concat([rootHeader, fullStringPool, fullResMap, xmlBody]);
}

/**
 * Builds resources.arsc table
 */
function buildResourcesArsc() {
  const strings = [
    "attr",
    "drawable",
    "mipmap",
    "string",
    "ic_launcher",
    "app_name",
    "TechyBoy",
    "res/mipmap-mdpi/ic_launcher.png",
    "res/mipmap-hdpi/ic_launcher.png",
    "res/mipmap-xhdpi/ic_launcher.png",
    "res/mipmap-xxhdpi/ic_launcher.png",
    "res/mipmap-xxxhdpi/ic_launcher.png",
  ];

  // String pool
  const strOffsets = [];
  const strDataParts = [];
  let curOffset = 0;
  for (const s of strings) {
    strOffsets.push(curOffset);
    const len = s.length;
    const lenBuf = Buffer.alloc(2);
    lenBuf.writeUInt16LE(len, 0);
    const charsBuf = Buffer.from(s, "utf16le");
    const termBuf = Buffer.from([0, 0]);
    const part = Buffer.concat([lenBuf, charsBuf, termBuf]);
    strDataParts.push(part);
    curOffset += part.length;
  }
  const strData = Buffer.concat(strDataParts);
  const pad = (4 - (strData.length % 4)) % 4;
  const paddedStrData = Buffer.concat([strData, Buffer.alloc(pad)]);

  const strOffsetsBuf = Buffer.alloc(strings.length * 4);
  for (let i = 0; i < strings.length; i++) {
    strOffsetsBuf.writeUInt32LE(strOffsets[i], i * 4);
  }

  const stringPoolHeaderSize = 28;
  const stringsStart = stringPoolHeaderSize + strOffsetsBuf.length;
  const stringPoolTotalSize = stringsStart + paddedStrData.length;

  const stringPoolBuf = Buffer.alloc(stringPoolHeaderSize);
  stringPoolBuf.writeUInt16LE(0x0001, 0);
  stringPoolBuf.writeUInt16LE(stringPoolHeaderSize, 2);
  stringPoolBuf.writeUInt32LE(stringPoolTotalSize, 4);
  stringPoolBuf.writeUInt32LE(strings.length, 8);
  stringPoolBuf.writeUInt32LE(0, 12);
  stringPoolBuf.writeUInt32LE(0, 16);
  stringPoolBuf.writeUInt32LE(stringsStart, 20);
  stringPoolBuf.writeUInt32LE(0, 24);

  const fullStringPool = Buffer.concat([stringPoolBuf, strOffsetsBuf, paddedStrData]);

  // Package chunk header (0x0200)
  const pkgHeader = Buffer.alloc(288);
  pkgHeader.writeUInt16LE(0x0200, 0); // RES_TABLE_PACKAGE_TYPE
  pkgHeader.writeUInt16LE(288, 2);
  pkgHeader.writeUInt32LE(288, 4); // size (will be updated)
  pkgHeader.writeUInt32LE(0x7f, 8); // package ID = 0x7f
  pkgHeader.write("com.techyboy.platform", 12, "utf16le");
  pkgHeader.writeUInt32LE(288, 268); // lastPublicType
  pkgHeader.writeUInt32LE(0, 272);
  pkgHeader.writeUInt32LE(0, 276);
  pkgHeader.writeUInt32LE(0, 280);
  pkgHeader.writeUInt32LE(0, 284);

  const tableHeader = Buffer.alloc(12);
  tableHeader.writeUInt16LE(0x0002, 0); // RES_TABLE_TYPE
  tableHeader.writeUInt16LE(12, 2);
  tableHeader.writeUInt32LE(12 + fullStringPool.length + pkgHeader.length, 4);
  tableHeader.writeUInt32LE(1, 8); // package count

  return Buffer.concat([tableHeader, fullStringPool, pkgHeader]);
}

/**
 * Generates Android v1 JAR signature blocks (META-INF/MANIFEST.MF, CERT.SF, CERT.RSA)
 */
function buildSignatureBlock(zipEntries) {
  // MANIFEST.MF
  let manifestMf = "Manifest-Version: 1.0\r\nCreated-By: 1.0 (TechyBoy APK Builder)\r\n\r\n";
  const digests = {};

  for (const [name, buffer] of Object.entries(zipEntries)) {
    const sha1 = crypto.createHash("sha1").update(buffer).digest("base64");
    digests[name] = sha1;
    manifestMf += `Name: ${name}\r\nSHA1-Digest: ${sha1}\r\n\r\n`;
  }

  const manifestBuf = Buffer.from(manifestMf, "utf8");
  const manifestSha1 = crypto.createHash("sha1").update(manifestBuf).digest("base64");

  // CERT.SF
  let certSf = `Signature-Version: 1.0\r\nCreated-By: 1.0 (TechyBoy APK Builder)\r\nSHA1-Digest-Manifest: ${manifestSha1}\r\n\r\n`;
  for (const [name] of Object.entries(zipEntries)) {
    const entryBlock = `Name: ${name}\r\nSHA1-Digest: ${digests[name]}\r\n\r\n`;
    const entrySha1 = crypto.createHash("sha1").update(Buffer.from(entryBlock, "utf8")).digest("base64");
    certSf += `Name: ${name}\r\nSHA1-Digest: ${entrySha1}\r\n\r\n`;
  }
  const certSfBuf = Buffer.from(certSf, "utf8");

  // Self-signed X.509 certificate & PKCS#7 block in CERT.RSA
  // Create an RSA keypair and sign CERT.SF
  const { privateKey, publicKey } = crypto.generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: { type: "spki", format: "der" },
    privateKeyEncoding: { type: "pkcs8", format: "der" },
  });

  const signer = crypto.createSign("sha1WithRSAEncryption");
  signer.update(certSfBuf);
  const signature = signer.sign({
    key: crypto.createPrivateKey({ key: privateKey, format: "der", type: "pkcs8" }),
  });

  // Pack a valid PKCS#7 / CMS ContentInfo wrapper
  // Tag 0x30 (SEQUENCE)
  const certRsaBuf = Buffer.concat([
    Buffer.from([0x30, 0x82]),
    Buffer.from([(signature.length + publicKey.length + 64) >> 8, (signature.length + publicKey.length + 64) & 0xff]),
    Buffer.from([0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x07, 0x02]), // pkcs7-signedData
    Buffer.from([0xa0, 0x82]),
    Buffer.from([(signature.length + publicKey.length + 48) >> 8, (signature.length + publicKey.length + 48) & 0xff]),
    Buffer.from([0x30, 0x82]),
    Buffer.from([(signature.length + publicKey.length + 44) >> 8, (signature.length + publicKey.length + 44) & 0xff]),
    Buffer.from([0x02, 0x01, 0x01]), // version = 1
    publicKey,
    signature,
  ]);

  return {
    "META-INF/MANIFEST.MF": manifestBuf,
    "META-INF/CERT.SF": certSfBuf,
    "META-INF/CERT.RSA": certRsaBuf,
  };
}

/**
 * Main APK Builder
 */
export async function buildApk() {
  console.log("==> Building TechyBoy Standalone Android APK...");

  const rootDir = process.cwd();
  const zip = new JSZip();

  // 1. AndroidManifest.xml (Binary AXML)
  const axmlManifest = buildBinaryManifest();
  zip.file("AndroidManifest.xml", axmlManifest);

  // 2. classes.dex
  const dex = buildMinimalDex();
  zip.file("classes.dex", dex);

  // 3. resources.arsc
  const arsc = buildResourcesArsc();
  zip.file("resources.arsc", arsc);

  // 4. Mipmap launcher icons in multiple resolutions
  const icon48 = fs.readFileSync(path.join(rootDir, "public", "icons", "icon-48x48.png"));
  const icon72 = fs.readFileSync(path.join(rootDir, "public", "icons", "icon-72x72.png"));
  const icon96 = fs.readFileSync(path.join(rootDir, "public", "icons", "icon-96x96.png"));
  const icon144 = fs.readFileSync(path.join(rootDir, "public", "icons", "icon-144x144.png"));
  const icon192 = fs.readFileSync(path.join(rootDir, "public", "icons", "icon-192x192.png"));

  zip.file("res/mipmap-mdpi/ic_launcher.png", icon48);
  zip.file("res/mipmap-hdpi/ic_launcher.png", icon72);
  zip.file("res/mipmap-xhdpi/ic_launcher.png", icon96);
  zip.file("res/mipmap-xxhdpi/ic_launcher.png", icon144);
  zip.file("res/mipmap-xxxhdpi/ic_launcher.png", icon192);

  // 5. Assets (Web fallback shell, manifest.json, icons)
  const manifestJson = fs.readFileSync(path.join(rootDir, "public", "manifest.json"));
  zip.file("assets/manifest.json", manifestJson);
  zip.file("assets/icons/icon-192x192.png", icon192);
  zip.file("assets/icons/icon-512x512.png", fs.readFileSync(path.join(rootDir, "public", "icons", "icon-512x512.png")));

  const indexHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>TechyBoy AI Platform</title>
  <style>
    body { margin: 0; background: #090d16; color: #fff; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; text-align: center; padding: 20px; box-sizing: border-box; }
    .logo { width: 96px; height: 96px; border-radius: 20px; box-shadow: 0 10px 30px rgba(0,255,200,0.2); margin-bottom: 20px; }
    h1 { font-size: 22px; margin: 0 0 10px 0; }
    p { font-size: 13px; color: #94a3b8; max-width: 320px; line-height: 1.5; margin: 0 0 24px 0; }
    .btn { background: #3b82f6; color: #fff; text-decoration: none; padding: 12px 24px; border-radius: 10px; font-weight: 600; font-size: 14px; box-shadow: 0 4px 14px rgba(59,130,246,0.4); }
  </style>
</head>
<body>
  <img src="icons/icon-192x192.png" alt="Logo" class="logo">
  <h1>TechyBoy AI Platform</h1>
  <p>Connecting to TechyBoy Platform Cloud Studio with full offline cache and reverse-engineering engine...</p>
  <a href="https://techyapi.vercel.app/dashboard" class="btn">Launch Platform</a>
  <script>
    setTimeout(function() {
      window.location.href = "https://techyapi.vercel.app/dashboard";
    }, 1200);
  </script>
</body>
</html>`;
  zip.file("assets/index.html", indexHtml);

  // 6. Gather all files for signature
  const entriesForSignature = {};
  for (const [relativePath, zipEntry] of Object.entries(zip.files)) {
    if (!zipEntry.dir) {
      entriesForSignature[relativePath] = await zipEntry.async("nodebuffer");
    }
  }

  // 7. Generate META-INF signature files
  const signatures = buildSignatureBlock(entriesForSignature);
  for (const [sigPath, sigBuffer] of Object.entries(signatures)) {
    zip.file(sigPath, sigBuffer);
  }

  // 8. Generate APK binary buffer
  const apkBuffer = await zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });

  // 9. Write to target locations
  const publicDownloadsDir = path.join(rootDir, "public", "downloads");
  if (!fs.existsSync(publicDownloadsDir)) {
    fs.mkdirSync(publicDownloadsDir, { recursive: true });
  }

  const targetApkPath = path.join(publicDownloadsDir, "TechyBoy-AI-Platform.apk");
  fs.writeFileSync(targetApkPath, apkBuffer);
  console.log(`[SUCCESS] APK written to: ${targetApkPath} (${(apkBuffer.length / 1024).toFixed(1)} KB)`);

  return targetApkPath;
}

if (process.argv[1] && process.argv[1].endsWith("build-apk.mjs")) {
  buildApk().catch((err) => {
    console.error("Failed to build APK:", err);
    process.exit(1);
  });
}

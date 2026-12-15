// 共通ファイル読み込み V1.1
// txt/md/csv はブラウザ内で文字コード判別（UTF-8 → Shift-JIS 回退）、docx は mammoth.js でクライアント側抽出。
// サーバーには抽出後のテキストのみが送られ、ファイル本体は送信しない。
(function () {
  var MAMMOTH_URL = 'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js';
  var MAX_FILE_BYTES = 20 * 1024 * 1024; // 20MB
  var TEXT_EXTS = ['txt', 'md', 'csv'];
  var DOCX_EXT = 'docx';

  var STR = {
    ja: {
      main: 'ファイルを選択またはドラッグ＆ドロップ',
      sub: '.txt / .md / .csv / .docx 対応。ブラウザ内で処理し、ファイルは送信しません。',
      mammothLoad: 'Word解析ライブラリを読み込めませんでした。ネットワークをご確認ください。',
      fewText: 'テキストをほとんど抽出できませんでした。文章を直接貼り付けることもできます。',
      done: 'テキスト抽出完了（',
      chars: '文字）',
      sep: '：',
      readFail: 'ファイルを読み込めませんでした。テキストを直接貼り付けてください。',
      readError: 'ファイルの読み込みに失敗しました。',
      docxFail: 'Wordファイルの解析に失敗しました。.docx 形式で保存し直してください。',
      tooBig: 'ファイルサイズは20MB以内にしてください。',
      badType: '対応していない形式です。.txt / .md / .csv / .docx をご利用ください。'
    },
    en: {
      main: 'Choose a file or drag & drop it here',
      sub: '.txt / .md / .csv / .docx — processed in your browser, not uploaded.',
      mammothLoad: 'Could not load the Word parser. Check your network connection.',
      fewText: 'Almost no text could be extracted. You can also paste the text directly.',
      done: 'Text extracted (',
      chars: ' chars)',
      sep: ' — ',
      readFail: 'Could not read the file. Paste the text directly instead.',
      readError: 'Failed to read the file.',
      docxFail: 'Could not parse the Word file. Re-save it as .docx and try again.',
      tooBig: 'File must be under 20MB.',
      badType: 'Unsupported format. Use .txt / .md / .csv / .docx.'
    }
  };

  function extOf(name) {
    var i = String(name || '').lastIndexOf('.');
    return i < 0 ? '' : String(name).slice(i + 1).toLowerCase();
  }

  // UTF-8 として不正なバイト列は Shift-JIS としてデコード（日本語テキストの文字化け対策）
  function decodeBytes(bytes) {
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch (e) {
      return new TextDecoder('shift_jis').decode(bytes);
    }
  }

  function loadMammoth(t) {
    if (window.mammoth) return Promise.resolve(window.mammoth);
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = MAMMOTH_URL;
      s.async = true;
      s.onload = function () { resolve(window.mammoth); };
      s.onerror = function () { reject(new Error(t.mammothLoad)); };
      document.head.appendChild(s);
    });
  }

  function attach(opts) {
    opts = opts || {};
    var ta = document.getElementById(opts.textarea || 'inputText');
    if (!ta) return;
    var charCount = document.getElementById(opts.charCount || 'charCount');
    var formError = document.getElementById(opts.formError || 'formError');
    var maxChars = opts.maxChars || 15000;
    var accept = opts.accept || '.txt,.md,.csv,.docx';
    var lang = /^en/i.test(document.documentElement.lang || '') ? 'en' : 'ja';
    var t = STR[lang];

    // アップロード領域を textarea の直前に挿入（コンパクトな横並びバー）
    var zone = document.createElement('label');
    zone.className = 'uploadzone';
    zone.innerHTML =
      '<span class="uploadicon">📎</span>' +
      '<span class="uploadtxt"><span class="uploadmain">' + t.main + '</span>' +
      '<span class="uploadsub">' + t.sub + '</span></span>' +
      '<input type="file" accept="' + accept + '" style="display:none">';
    ta.parentNode.insertBefore(zone, ta);

    var input = zone.querySelector('input[type=file]');
    var status = document.createElement('div');
    status.className = 'filename';
    status.style.display = 'none';
    ta.parentNode.insertBefore(status, zone.nextSibling);

    function setStatus(msg, isError) {
      status.textContent = msg;
      status.style.display = msg ? 'block' : 'none';
      status.style.color = isError ? '#c0392b' : '#15704a';
    }
    function showError(msg) {
      if (formError) { formError.textContent = msg; formError.classList.add('show'); }
      setStatus(msg, true);
    }
    function refreshCount() {
      if (ta.value.length > maxChars) ta.value = ta.value.slice(0, maxChars);
      if (charCount) charCount.textContent = ta.value.length + ' / ' + maxChars + (lang === 'en' ? '' : '文字');
      ta.dispatchEvent(new Event('input', { bubbles: true }));
    }

    function fillText(text, fname) {
      text = (text || '')
        .replace(/\r\n/g, '\n')
        .replace(/[ \t]+/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
      ta.value = text;
      refreshCount();
      if (text.length < 50) {
        setStatus(fname + t.sep + t.fewText, true);
      } else {
        setStatus(fname + t.sep + t.done + text.length.toLocaleString() + t.chars);
      }
      ta.focus();
    }

    function readTextFile(f) {
      var reader = new FileReader();
      reader.onload = function () {
        try { fillText(decodeBytes(new Uint8Array(reader.result)), f.name); }
        catch (e) { showError(t.readFail); }
      };
      reader.onerror = function () { showError(t.readError); };
      reader.readAsArrayBuffer(f);
    }

    function readDocx(f) {
      loadMammoth(t).then(function (m) {
        var reader = new FileReader();
        reader.onload = function () {
          m.extractRawText({ arrayBuffer: reader.result })
            .then(function (res) { fillText(res.value, f.name); })
            .catch(function () { showError(t.docxFail); });
        };
        reader.onerror = function () { showError(t.readError); };
        reader.readAsArrayBuffer(f);
      }).catch(function (e) { showError(e.message); });
    }

    function handleFile(f) {
      if (!f) return;
      if (f.size > MAX_FILE_BYTES) { showError(t.tooBig); input.value = ''; return; }
      var ext = extOf(f.name);
      if (DOCX_EXT === ext) { readDocx(f); }
      else if (TEXT_EXTS.indexOf(ext) >= 0) { readTextFile(f); }
      else { showError(t.badType); input.value = ''; }
    }

    input.addEventListener('change', function () { handleFile(input.files && input.files[0]); });

    ['dragover', 'dragleave', 'drop'].forEach(function (ev) {
      zone.addEventListener(ev, function (e) {
        e.preventDefault();
        e.stopPropagation();
        zone.classList.toggle('on', ev === 'dragover');
        if (ev === 'drop') handleFile(e.dataTransfer && e.dataTransfer.files[0]);
      });
    });
    ta.addEventListener('dragover', function (e) { e.preventDefault(); });
    ta.addEventListener('drop', function (e) { e.preventDefault(); handleFile(e.dataTransfer && e.dataTransfer.files[0]); });
  }

  window.FileReadWidget = { attach: attach };
})();

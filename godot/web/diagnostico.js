// Tela de carregamento da versão web. Mostra o andamento e, se o jogo não abrir,
// diz onde parou e com que aparelho, para dar para mandar uma captura.
// Nada é enviado para lugar nenhum: o relatório só aparece na tela.
(function () {
	'use strict';
	var DEMORA = 30000;     // sem abrir depois disto, mostra o relatório
	var SEM_TELA = 10000;   // motor ligado e o menu não apareceu
	var CHAVE = 'fl_carga';
	var inicio = Date.now();
	var etapa = 'abrindo a página';
	var erros = [];
	var pronto = false;
	var motorLigadoEm = 0;
	var viuStatus = false;
	var detalhado = false;
	var anterior = null;

	try {
		var g = JSON.parse(localStorage.getItem(CHAVE));
		if (g && Date.now() - g.t < 5 * 60000) anterior = g.etapa;
	} catch (e) { /* sem armazenamento: segue sem esta informação */ }

	function guardar() {
		try { localStorage.setItem(CHAVE, JSON.stringify({ t: Date.now(), etapa: etapa })); } catch (e) { }
	}

	function anotar(txt) {
		txt = String(txt).slice(0, 220);
		if (erros.indexOf(txt) < 0) erros.push(txt);
		if (erros.length > 6) erros.shift();
	}

	window.addEventListener('error', function (ev) {
		var alvo = ev.target;
		if (alvo && alvo !== window && (alvo.src || alvo.href)) {
			anotar('não carregou: ' + String(alvo.src || alvo.href).split('/').pop());
		} else {
			anotar(ev.message || 'erro sem descrição');
		}
	}, true);
	window.addEventListener('unhandledrejection', function (ev) {
		anotar((ev.reason && (ev.reason.message || ev.reason)) || 'falha sem descrição');
	});
	window.addEventListener('webglcontextlost', function () {
		anotar('o navegador desligou os gráficos (WebGL perdido), em geral por falta de memória');
		if (pronto) { pronto = false; mostrarRelatorio(); }
	}, true);
	var erroOriginal = console.error;
	console.error = function () {
		try { anotar(Array.prototype.join.call(arguments, ' ')); } catch (e) { }
		return erroOriginal.apply(console, arguments);
	};

	var caixa = document.createElement('div');
	caixa.id = 'fl-carga';
	caixa.setAttribute('style', 'position:fixed;left:0;top:0;right:0;bottom:0;z-index:50;background:#0c0f0d;color:#dbe6d3;' +
		'font-family:-apple-system,Roboto,Arial,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;' +
		'padding:24px;box-sizing:border-box;text-align:center;overflow:auto;touch-action:pan-y');
	function peca(tag, estilo, texto) {
		var e = document.createElement(tag);
		e.setAttribute('style', estilo);
		if (texto) e.textContent = texto;
		caixa.appendChild(e);
		return e;
	}
	peca('div', 'font-size:30px;font-weight:800;letter-spacing:3px;color:#ffd28a', 'FRONTLINE');
	var frase = peca('div', 'font-size:18px;margin-top:18px', 'Carregando…');
	var trilho = peca('div', 'width:70%;max-width:320px;height:10px;border-radius:5px;background:#2f3b32;margin-top:14px;overflow:hidden');
	var barra = document.createElement('div');
	barra.setAttribute('style', 'height:100%;width:4%;background:#d39a45');
	trilho.appendChild(barra);
	var nota = peca('div', 'font-size:14px;color:#93a68c;margin-top:12px', 'Na primeira vez o jogo baixa cerca de 16 MB.');
	var relatorio = peca('div', 'display:none;font-size:14px;line-height:1.45;text-align:left;white-space:pre-wrap;word-break:break-word;' +
		'background:#131815;border:1px solid #d39a45;border-radius:10px;padding:12px;margin-top:18px;max-width:420px;width:100%;box-sizing:border-box');
	var botao = peca('button', 'display:none;margin-top:14px;font-size:17px;font-weight:700;padding:12px 26px;border-radius:10px;' +
		'border:2px solid #d39a45;background:#2a2214;color:#ffd28a', 'Tentar de novo');
	botao.addEventListener('click', function () { window.location.reload(); });

	function colocar() {
		if (!document.body) return false;
		if (!caixa.parentNode && !pronto) document.body.appendChild(caixa);
		return true;
	}
	if (!colocar()) {
		var olho = new MutationObserver(function () { if (colocar()) olho.disconnect(); });
		olho.observe(document.documentElement, { childList: true });
	}

	function aparelho() {
		var ua = navigator.userAgent;
		var ios = ua.match(/(?:iPhone|CPU) OS (\d+[_\d]*)/);
		var safari = ua.match(/Version\/(\d+(?:\.\d+)?)/);
		var nome = /CriOS/.test(ua) ? 'Chrome no iPhone' : /FxiOS/.test(ua) ? 'Firefox no iPhone' :
			safari && /Safari/.test(ua) ? 'Safari ' + safari[1] : /Chrome\/(\d+)/.test(ua) ? 'Chrome ' + ua.match(/Chrome\/(\d+)/)[1] : 'outro navegador';
		var sistema = ios ? 'iOS ' + ios[1].replace(/_/g, '.') : /Android/.test(ua) ? 'Android' : 'computador ou outro';
		return sistema + ' · ' + nome;
	}

	var graficos = null;
	function temWebGL2() {
		if (graficos === null) {
			try {
				var gl = document.createElement('canvas').getContext('webgl2');
				graficos = !!gl;
				var solta = gl && gl.getExtension('WEBGL_lose_context');
				if (solta) solta.loseContext();
			} catch (e) { graficos = false; }
		}
		return graficos;
	}

	function mostrarRelatorio() {
		detalhado = true;
		colocar();
		frase.textContent = 'O jogo não está abrindo';
		trilho.style.display = 'none';
		nota.textContent = 'Tire uma captura desta tela e mande para quem enviou o link. Pode esperar mais um pouco: se abrir, esta tela some.';
		relatorio.style.display = 'block';
		botao.style.display = 'inline-block';
		var linhas = [
			'Parou em: ' + etapa,
			'Tempo: ' + Math.round((Date.now() - inicio) / 1000) + ' s',
			'Aparelho: ' + aparelho(),
			'WebAssembly: ' + (typeof WebAssembly === 'object' ? 'sim' : 'NÃO (o Modo de Isolamento do iPhone desliga)'),
			'WebGL 2: ' + (temWebGL2() ? 'sim' : 'NÃO'),
			'Tela: ' + window.innerWidth + ' x ' + window.innerHeight + ' (x' + (window.devicePixelRatio || 1) + ')'
		];
		if (anterior) linhas.push('A tentativa anterior parou em: ' + anterior);
		linhas.push('Erros: ' + (erros.length ? '\n- ' + erros.join('\n- ') : 'nenhum registrado'));
		relatorio.textContent = linhas.join('\n');
	}

	// chamado pelo próprio jogo quando o menu já está desenhado
	window.frontlinePronto = function () {
		pronto = true;
		try { localStorage.removeItem(CHAVE); } catch (e) { }
		if (caixa.parentNode) caixa.parentNode.removeChild(caixa);
	};

	function olhar() {
		if (pronto) return;
		colocar();
		var status = document.getElementById('status');
		var progresso = document.getElementById('status-progress');
		var aviso = document.getElementById('status-notice');
		var nova = etapa;
		if (status) viuStatus = true;
		if (aviso && aviso.textContent.trim()) {
			anotar(aviso.textContent.trim());
			nova = 'o motor mostrou um erro';
		} else if (viuStatus && !status) {
			nova = 'motor ligado, esperando a tela do jogo';
			if (!motorLigadoEm) motorLigadoEm = Date.now();
		} else if (progresso && progresso.max > 1 && progresso.value > 0) {
			var parte = Math.min(1, progresso.value / progresso.max);
			barra.style.width = Math.max(4, Math.round(parte * 100)) + '%';
			nova = parte < 0.995 ? 'baixando o jogo (' + Math.floor(parte * 10) * 10 + '%)' : 'ligando o jogo';
			if (!detalhado) frase.textContent = parte < 0.995 ? 'Baixando o jogo… ' + Math.round(parte * 100) + '%' : 'Ligando o jogo…';
		} else if (typeof window.Engine === 'function') {
			nova = 'motor baixado, começando';
		} else if (document.getElementById('canvas')) {
			nova = 'baixando o motor (index.js)';
		}
		if (nova !== etapa) { etapa = nova; guardar(); }
		var travou = Date.now() - inicio > DEMORA || (motorLigadoEm && Date.now() - motorLigadoEm > SEM_TELA) ||
			etapa === 'o motor mostrou um erro';
		if (travou || detalhado) mostrarRelatorio();
		setTimeout(olhar, 500);
	}
	guardar();
	olhar();
})();

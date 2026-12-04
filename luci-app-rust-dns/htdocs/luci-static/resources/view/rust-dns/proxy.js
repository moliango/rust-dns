'use strict';
'require form';
'require view';

/*
 * SPDX-License-Identifier: GPL-3.0-only
 *
 * GitHub proxy settings.
 *
 * The option is shared by the geodata/adlist updater and the release
 * package downloader (System Upgrade).  It is a URL prefix, not an HTTP
 * proxy: the configured value is prepended to the GitHub URL.  An empty
 * value means direct connections, which is the default.
 *
 * Since 0.1.8 the release API check connects directly and the prefix is
 * only used when downloading release assets, so a proxy that does not
 * support api.github.com still leaves the update check working.
 */

return view.extend({
	render() {
		const m = new form.Map('rust-dns', _('Proxy Settings'),
			_('Set the GitHub proxy prefix used for geodata and release package downloads. Leave it blank to connect directly.'));

		const s = m.section(form.NamedSection, 'config', 'rust-dns');

		const o = s.option(form.Value, 'github_proxy', _('GitHub Proxy'),
			_('URL prefix for GitHub downloads, for example https://gh-proxy.com/. ' +
			  'The trailing slash is optional. Leave blank to download directly.') +
			'<br>' +
			_('Since 0.1.8 the update check connects to the GitHub API directly; ' +
			  'this prefix is only used for downloads.'));
		o.placeholder = 'https://gh-proxy.com/';
		o.rmempty = true;
		o.default = '';

		return m.render();
	}
});

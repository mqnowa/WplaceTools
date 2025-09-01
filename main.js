class FetchSpy {
    /** @param {function(Response):void} callback */
    constructor(callback) {
        this.callback = callback;
        this.#spy();
    }

    /** @returns {Response} */
    #spy() {
        const origin = window.fetch;
        window.fetch = async (...args) => {
            let res = await origin.apply(window, args);
            let bodyOverride = this.callback(res.clone());
            if (bodyOverride !== undefined) {
                res = new Response(bodyOverride, {
                    bodyUsed: res.bodyUsed,
                    headers: res.headers,
                    ok: res.ok,
                    redirected: res.redirected,
                    status: res.status,
                    statusText: res.statusText,
                    type: res.type,
                    url: res.url
                });
            }
            return res;
        };
    }
}

class OverrideImageGenerator {
    constructor () {
        const openDBRequest = indexedDB.open("com.mqnowa.wplaceoverlay", 1);
        /** @type {{tx: number, ty: number, x: number, y: number, data: ImageData, name: string}[]} */
        this.templates = [];
        openDBRequest.onsuccess = ev => {
            this.db = ev.target.result;
            this.loadTemplates();
        }
    }

    async loadTemplates() {
        // TODO
    }

    async addTemplate(tx, ty, x, y, data, name) {
        const template = {tx, ty, x, y, data, name};
        const tran = this.db.transaction("templates", "readwrite");
        const store = tran.objectStore("templates");
        const req = store.add(template);
        req.onsuccess = ev => {
            template.id = ev.target.result;
            this.templates.push(template);
        }
    }

    async removeTemplate(id) {
        const tran = this.db.transaction("templates", "readwrite");
        const store = tran.objectStore("templates");
        const req = store.delete(id);
        req.onsuccess = ev => {
            this.templates = this.templates.filter(x => x.id !== id);
        }
    }

    listTemplates() {
        return this.templates.map(x => { return { id: x.id, name: x.name } });
    }

    async clearTemplates() {
        const tran = this.db.transaction("templates", "readwrite");
        const store = tran.objectStore("templates");
        const req = store.clear();
        req.onsuccess = ev => {
            this.templates = [];
        }
    }
}

class WplaceOverlay {
    constructor () {
        new FetchSpy(this.fetchCallback);
        this.imGen = new OverrideImageGenerator();
    }

    wpGetPixcelInfoCallback(data, tx, ty, x, y) {
        console.log(data, tx, ty, x, y);
        return data;
    }

    wpGetTileImgCallback(data, tx, ty) {
        console.log(data, tx, ty);
    }

    /** @param {Response} res */
    fetchCallback = (res) => {
        if (res.url.startsWith("https://backend.wplace.live/s0/pixel/")) {
            const [tile, pos] = res.url.slice(37).split("?");
            const [tx, ty] = tile.split("/");
            const [x, y] = pos.split("&").map(x => x.split("=")[1]);
            res.json().then(data => this.wpGetPixcelInfoCallback(data, tx, ty, x, y));
        } else if (res.url.startsWith("https://backend.wplace.live/files/s0/tiles/")) {
            const [tx, ty] = res.url.slice(43).split("/");
            this.wpGetTileImgCallback(res.body, tx, ty);
        } else {
            console.log(res);
        }
    }
}

(() => {
    new WplaceOverlay();
})();
'use strict';

class NodeGenerics {
    // Device filter values that are not device IDs.
    static ALL_DEVICES = 'all';
    static NO_DEVICE = 'none';

    constructor (node) {
        this.node = { ...node };
        this.functions = [];
        this.installations = [];
        this.selectedServer = RED.nodes.node(node.server.id ?? node.server);
        this.selectedInstallation = undefined;
        this.selectedFunction = undefined;
        this.selectedTopic = undefined;
        this.devices = [];
        this.devicesById = new Map();
        this.deviceFilter = NodeGenerics.ALL_DEVICES;
        this.searchText = '';
        this.functionRequest = 0;

        this.addFunctionFilters();

        $('select#node-input-server').on('change', function (e) {
            this.selectedServer = RED.nodes.node(e.target.value ?? this.node.server.id);
            if (this.selectedServer) {
                this.serverSelected();
            }
        }.bind(this));

        $('select#node-input-installation_id').on('change', function (e) {
            let val = e.target.value;
            if (!e.isTrigger && this.installations !== undefined) {
                this.installations.forEach(inst => {
                    let id = val ? parseInt(val) : this.node.installation_id;
                    if (inst.id === id) {
                        this.selectedInstallation = inst;
                    }
                });
                if (this.selectedServer) {
                    this.installationSelected();
                }
            }
        }.bind(this));

        $('select#node-input-function_id').on('change', function (e) {
            let val = e.target.value;
            if (!e.isTrigger && this.functions !== undefined) {
                this.functions.forEach(fun => {
                    let id = val ? parseInt(val) : this.node.function_id;
                    if (fun.id === id) {
                        this.selectedFunction = fun;
                    }
                });
                if (this.selectedServer) {
                    this.functionSelected();
                }
            }
        }.bind(this));
    };

    // Adds a device selector and a search field above the function list, so
    // that installations with many functions can be narrowed down. The rows
    // are injected here instead of in every node template.
    addFunctionFilters () {
        let functionRow = $('select#node-input-function_id').closest('.form-row');
        if (functionRow.length === 0 || functionRow.siblings('.lynx-function-filter').length > 0) {
            return;
        }
        let deviceRow = $('<div class="form-row lynx-function-filter">' +
            '<label for="lynx-device-filter"><i class="fa fa-microchip"></i> Device</label> ' +
            '<select id="lynx-device-filter"></select>' +
            '</div>');
        let searchRow = $('<div class="form-row lynx-function-filter">' +
            '<label for="lynx-function-search"><i class="fa fa-search"></i> Search</label> ' +
            '<input type="text" id="lynx-function-search" autocomplete="off" ' +
            'placeholder="Name, type, device or topic">' +
            '</div>');
        functionRow.before(deviceRow, searchRow);

        deviceRow.find('select').on('change', (e) => {
            this.deviceFilter = e.target.value || NodeGenerics.ALL_DEVICES;
            this.renderFunctions();
        });
        searchRow.find('input').on('input', (e) => {
            this.searchText = e.target.value;
            this.renderFunctions();
        });
    };

    functionName (fun) {
        return fun?.meta?.name ?? ('Function ' + fun.id);
    };

    deviceName (dev) {
        return dev?.meta?.name ?? ('Device ' + dev.id);
    };

    // A function's link to a device (meta.device_id) is optional, and it can
    // point to a device that has been deleted. Both count as "no device".
    deviceKey (fun) {
        let id = fun?.meta?.device_id;
        if (id !== undefined && id !== null && this.devicesById.has(String(id))) {
            return String(id);
        }
        return NodeGenerics.NO_DEVICE;
    };

    matchesSearch (fun) {
        let terms = this.searchText.toLowerCase().split(/\s+/).filter(t => t.length > 0);
        if (terms.length === 0) {
            return true;
        }
        let fields = [this.functionName(fun), fun.type ?? '', String(fun.id)];
        let dev = this.devicesById.get(this.deviceKey(fun));
        if (dev) {
            fields.push(this.deviceName(dev));
        }
        Object.keys(fun.meta ?? {})
            .filter(key => key.startsWith('topic_'))
            .forEach(key => fields.push(fun.meta[key]));
        let text = fields.join(' ').toLowerCase();
        return terms.every(term => text.includes(term));
    };

    renderDevices () {
        let select = $('#lynx-device-filter');
        if (select.length === 0) {
            return;
        }
        let counts = new Map();
        this.functions.forEach(fun => {
            let key = this.deviceKey(fun);
            counts.set(key, (counts.get(key) ?? 0) + 1);
        });
        let opts = [new Option('All devices (' + this.functions.length + ')', NodeGenerics.ALL_DEVICES)];
        this.devices
            .filter(dev => counts.has(String(dev.id)))
            .forEach(dev => {
                let key = String(dev.id);
                opts.push(new Option(this.deviceName(dev) + ' (' + counts.get(key) + ')', key));
            });
        if (counts.has(NodeGenerics.NO_DEVICE)) {
            opts.push(new Option('No device (' + counts.get(NodeGenerics.NO_DEVICE) + ')', NodeGenerics.NO_DEVICE));
        }
        if (!opts.some(opt => opt.value === this.deviceFilter)) {
            this.deviceFilter = NodeGenerics.ALL_DEVICES;
        }
        select.empty().append(opts).val(this.deviceFilter);
    };

    // Fills the function list from the device filter and the search text.
    // If the selected function is filtered out, the first visible function is
    // selected instead. If nothing matches, the previous selection is kept and
    // a disabled placeholder is shown (a disabled option has no value, so the
    // editor does not overwrite function_id with it on save).
    renderFunctions (forceSelect = false) {
        let select = $('select#node-input-function_id');
        let visible = this.functions.filter(fun =>
            (this.deviceFilter === NodeGenerics.ALL_DEVICES || this.deviceKey(fun) === this.deviceFilter) &&
            this.matchesSearch(fun));

        select.empty();
        if (visible.length === 0) {
            if (this.functions.length > 0) {
                let placeholder = new Option('No matching functions', '', true, true);
                placeholder.disabled = true;
                select.append(placeholder);
            }
            return;
        }

        let changed = forceSelect;
        if (!visible.includes(this.selectedFunction)) {
            this.selectedFunction = visible[0];
            changed = true;
        }
        let opts = visible.map(fun => {
            let label = this.functionName(fun);
            let dev = this.devicesById.get(this.deviceKey(fun));
            if (this.deviceFilter === NodeGenerics.ALL_DEVICES && dev) {
                label += ' (' + this.deviceName(dev) + ')';
            }
            let selected = fun === this.selectedFunction;
            return new Option(label, fun.id, selected, selected);
        });
        select.append(opts);
        if (changed) {
            this.functionSelected();
        }
    };

    functionSelected = () => {
        let inputType = $('#node-input-type');
        inputType.empty();
        let alreadySelected = false;
        let shouldSelectFirst = true;
        let btns = Object.keys(this.selectedFunction.meta)
            .filter(key => key.startsWith('topic_'))
            .map(key => {
                let val = this.selectedFunction.meta[key];
                let metaType = key.substring(key.indexOf('_') + 1);
                let topicButton = this.getTopicButton(key, metaType, val);
                // Prefer matching on the stored meta key (unambiguous). Fall
                // back to matching by value for nodes saved before the key
                // itself was persisted.
                let isMatch = this.node.topic_type ? key === this.node.topic_type : val === this.node.topic;
                if (isMatch && !alreadySelected) {
                    alreadySelected = true;
                    shouldSelectFirst = false;
                    topicButton.click();
                }
                return topicButton;
            });
        inputType.append(btns);

        if (shouldSelectFirst) {
            let btns = inputType.children();
            if (btns.length > 0) btns[0].click();
        }
    };

    getTopicButton = (metaKey, metaType, metaValue) => {
        let btn = $('<button type="button" id="type-' + metaType + '" value="' + metaValue + '" class="red-ui-button toggle type-button-group">' + metaType + '<button/>');
        btn.on('click', (e) => {
            $('.type-button-group').removeClass('selected');
            btn.addClass('selected');
            this.selectedTopic = metaValue;
            this.selectedTopicKey = metaKey;
        });
        return btn[0];
    };

    installationSelected () {
        let installationId = this.selectedInstallation.id;
        let params = {
            url: this.selectedServer.url,
            apiKey: this.selectedServer.api_key
        };
        // Ignore answers for an installation that is no longer selected.
        let request = ++this.functionRequest;
        let functions = $.getJSON('lynx/functions/' + installationId, params);
        // Devices only drive the filter. If they cannot be fetched, every
        // function is listed under "No device".
        let devices = $.getJSON('lynx/devices/' + installationId, params)
            .then(data => data, () => $.Deferred().resolve([]));

        $.when(functions, devices).done(function (functionResult, deviceData) {
            if (request !== this.functionRequest) {
                return;
            }
            let data = functionResult[0];
            if (!Array.isArray(data)) {
                return;
            }
            this.devices = (Array.isArray(deviceData) ? deviceData : []).sort((a, b) =>
                this.deviceName(a).toLowerCase().localeCompare(this.deviceName(b).toLowerCase()));
            this.devicesById = new Map(this.devices.map(dev => [String(dev.id), dev]));
            this.functions = data.sort((a, b) => {
                let aVal = a?.meta?.name ?? '';
                let bVal = b?.meta?.name ?? '';
                return aVal.toLowerCase().localeCompare(bVal.toLowerCase());
            });

            this.selectedFunction = this.functions.find(fun => fun.id === this.node.function_id);
            // Open on the saved function's device so that its siblings are
            // listed; a new node starts with all functions.
            this.deviceFilter = this.selectedFunction
                ? this.deviceKey(this.selectedFunction)
                : NodeGenerics.ALL_DEVICES;
            this.renderDevices();
            this.renderFunctions(true);
        }.bind(this));
    };

    serverSelected () {
        let select = $('select#node-input-installation_id');

        $.getJSON('lynx/installations', {
            url: this.selectedServer.url,
            apiKey: this.selectedServer.api_key,
        }, function (data) {
            select.empty();
            if (Array.isArray(data)) {
                let shouldSelectFirst = true;
                this.installations = data;
                let opts = this.installations.map(installation => {
                    let selected = this.node.installation_id === installation.id;
                    if (selected) {
                        shouldSelectFirst = false;
                        this.selectedInstallation = installation;
                    }
                    return new Option(installation.name, installation.id, selected, selected);
                });
                if (this.installations.length > 0) {
                    if (shouldSelectFirst) {
                        this.selectedInstallation = this.installations[0];
                    }
                    select.append(opts);
                    this.installationSelected();
                }
            }
        }.bind(this));
    };
}

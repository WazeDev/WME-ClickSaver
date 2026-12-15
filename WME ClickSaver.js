// ==UserScript==
// @name            WME ClickSaver
// @namespace       https://greasyfork.org/users/45389
// @version         2026.12.15.001
// @description     Various UI changes to make editing faster and easier.
// @author          MapOMatic
// @include         /^https:\/\/(www|beta)\.waze\.com\/(?!user\/)(.{2,6}\/)?editor\/?.*$/
// @license         GNU GPLv3
// @connect         greasyfork.org
// @contributionURL https://github.com/WazeDev/Thank-The-Authors
// @grant           GM_xmlhttpRequest
// @require         https://greasyfork.org/scripts/24851-wazewrap/code/WazeWrap.js
// @require         https://update.greasyfork.org/scripts/509664/WME%20Utils%20-%20Bootstrap.js
// ==/UserScript==

/* global $ */
/* global WazeWrap */
/* global bootstrap */

(function main() {
    'use strict';

    const updateMessage = 'Added new keyboard shortcuts (configure them in Keyboard shortcuts menu):' +
        '<ul>' +
        '<li>Toggle new segment all turns allowed</li>' +
        '<li>Toggle compact mode</li>' +
        '<li>Remove street name</li>' +
        '<li>Remove city name</li>' +
        '<li>Remove street and city name</li>' +
        '<li>Add alt city</li>' +
        '<li>Swap driving/walking segment type</li>' +
        '</ul>';
    const scriptName = GM_info.script.name;
    const scriptVersion = GM_info.script.version;
    const downloadUrl = 'https://greasyfork.org/scripts/369629-wme-clicksaver/code/WME%20ClickSaver.user.js';
    const forumUrl = 'https://www.waze.com/discuss/t/script-wme-clicksaver/248374';
    const translationsUrl = 'https://sheets.googleapis.com/v4/spreadsheets/1ZlE9yhNncP9iZrPzFFa-FCtYuK58wNOEcmKqng4sH1M/values/ClickSaver';
    const apiKey = 'YTJWNVBVRkplbUZUZVVGMFl6aFVjMjVOTW0wNU5GaG5kVE40TUZoNWJVZEhWbU5rUjNacVdtdFlWUT09';
    const DEC = s => atob(atob(s));
    let sdk;
    let translations = null;

    /* eslint-disable object-curly-newline */
    const roadTypeDropdownSelector = 'div.road-type-select, div[class*="roadTypeSelect--"]';
    const roadTypeChipSelector = 'wz-chip-select.road-type-chip-select';
    const roadTypeChipItemSelector = `${roadTypeChipSelector} wz-checkable-chip`;
    const addressEditSelector = '#segment-edit-general div.address-edit';
    const roadTypeLabelSelector = '#segment-edit-general div.road-type-control > wz-label';
    const settingsStoreName = 'clicksaver_settings';
    const defaultLocale = 'en-us';
    // Road types defined in the WME SDK documentation
    const wmeRoadType = {
        ALLEY: 22,
        FERRY: 15,
        FREEWAY: 3,
        MAJOR_HIGHWAY: 6,
        MINOR_HIGHWAY: 7,
        OFF_ROAD: 8,
        PARKING_LOT_ROAD: 20,
        PEDESTRIAN_BOARDWALK: 10,
        PRIMARY_STREET: 2,
        PRIVATE_ROAD: 17,
        RAILROAD: 18,
        RAMP: 4,
        RUNWAY_TAXIWAY: 19,
        STAIRWAY: 16,
        STREET: 1,
        WALKING_TRAIL: 5,
        WALKWAY: 9
    };
    const roadTypeSettings = {
        St: { id: wmeRoadType.STREET, wmeColor: '#ffffeb', svColor: '#ffffff', category: 'streets' },
        PS: { id: wmeRoadType.PRIMARY_STREET, wmeColor: '#f0ea58', svColor: '#cba12e', category: 'streets' },
        Pw: { id: wmeRoadType.ALLEY, wmeColor: '#64799a', svColor: '#64799a', category: 'streets' },
        mH: { id: wmeRoadType.MINOR_HIGHWAY, wmeColor: '#69bf88', svColor: '#ece589', category: 'highways' },
        MH: { id: wmeRoadType.MAJOR_HIGHWAY, wmeColor: '#45b8d1', svColor: '#c13040', svTextColor: '#ffffff', category: 'highways' },
        Fw: { id: wmeRoadType.FREEWAY, wmeColor: '#c577d2', svColor: '#387fb8', category: 'highways' },
        Rmp: { id: wmeRoadType.RAMP, wmeColor: '#b3bfb3', svColor: '#58c53b', category: 'highways' },
        OR: { id: wmeRoadType.OFF_ROAD, wmeColor: '#867342', wmeTextColor: '#ffffff', svColor: '#82614a', svTextColor: '#ffffff', category: 'otherDrivable' },
        PLR: { id: wmeRoadType.PARKING_LOT_ROAD, wmeColor: '#ababab', svColor: '#2282ab', category: 'otherDrivable' },
        PR: { id: wmeRoadType.PRIVATE_ROAD, wmeColor: '#beba6c', svColor: '#00ffb3', category: 'otherDrivable' },
        Fer: { id: wmeRoadType.FERRY, wmeColor: '#d7d8f8', svColor: '#ff8000', category: 'otherDrivable' },
        RR: { id: wmeRoadType.RAILROAD, wmeColor: '#c62925', wmeTextColor: '#ffffff', svColor: '#ffffff', category: 'nonDrivable' },
        RT: { id: wmeRoadType.RUNWAY_TAXIWAY, wmeColor: '#ffffff', svColor: '#00ff00', category: 'nonDrivable' },
        WT: { id: wmeRoadType.WALKING_TRAIL, wmeColor: '#b0a790', svColor: '#00ff00', category: 'pedestrian' },
        PB: { id: wmeRoadType.PEDESTRIAN_BOARDWALK, wmeColor: '#9a9a9a', svColor: '#0000ff', svTextColor: '#ffffff', category: 'pedestrian' },
        Sw: { id: wmeRoadType.STAIRWAY, wmeColor: '#999999', svColor: '#b700ff', svTextColor: '#ffffff', category: 'pedestrian' }
    };
    const defaultAddressRoadTypes = ['PLR', 'PR', 'RR', 'PB', 'OR'];
    const roadTypeDropdownOption = {
        DEFAULT: 'DEFAULT',
        NONE: 'NONE',
        CONNECTED_CITY: 'CONNECTED_CITY'
    };

    const defaultTranslation = {
        roadTypeButtons: Object.fromEntries(Object.keys(roadTypeSettings).map(rt => [rt, { text: rt }])),
        prefs: {
            dropdownHelperGroup: 'DROPDOWN HELPERS',
            roadTypeButtons: 'Add road type buttons',
            useOldRoadColors: 'Use old road colors',
            setCityToDefault: 'Keep default value',
            setStreetCityToNone: 'Set Street/City to None (new seg\'s only)',
            setStreetCityToNoneTooltip: 'NOTE: Only works if connected directly or indirectly'
                + ' to a segment with State / Country already set.',
            setCityToConnectedSegCity: 'Set City to connected segment\'s City',
            timeSaversGroup: 'TIME SAVERS',
            discussionForumLinkText: 'Discussion Forum',
            showAddAltCityButton: 'Show "Add alt city" button',
            showSwapDrivingWalkingButton: 'Show "Swap driving<->walking segment type" button',
            showSwapDrivingWalkingButtonTooltip: 'Swap between driving-type and walking-type segments. WARNING! This will DELETE and recreate the segment.',
            showSwapStreetNamesButton: 'Show swap primary and alternative street name button',
            swapWholeAddress: 'Include city name when swapping street names',
            addCompactColors: 'Add colors to compact mode road type buttons',
            hideUncheckedRoadTypeButtons: 'Hide unchecked road type buttons in compact mode',
            showAddressRemovalButtons: 'Show address removal buttons',
            removeStreetButton: 'Street',
            removeStreetButtonTooltip: 'If you have different cities selected and you remove the street name, the street name will display as "No common street".',
            removeCityButton: 'City',
            removeAddressButton: 'Address (street & city)'
        },
        swapSegmentTypeWarning: 'This will DELETE the segment and recreate it. Any speed data will be lost. This message will only be displayed once. Continue?',
        swapSegmentTypeErrorPaths: 'Paths must be removed from segment before changing between driving and pedestrian road type.',
        swapSegmentTypeErrorClosures: 'Cannot swap a segment with active road closures.',
        swapSegmentTypeErrorJunctionBox: 'Cannot swap a segment that is part of a junction box.',
        swapSegmentTypeErrorDeletePermission: 'You do not have permission to delete this segment.',
        swapSegmentTypeErrorMixedSelection: 'Cannot swap a mixed selection of driving and pedestrian segments.',
        swapSegmentTypeErrorDeleteFailed: 'This segment cannot be deleted.',
        swapSegmentTypeErrorDeleteFailedUndone: 'This segment cannot be deleted. Previous deletions were undone.',
        swapSegmentTypeErrorDeleteFailedReload: 'This segment cannot be deleted. Reload without saving to restore previously deleted segments.',
        swapSegmentTypeErrorRecreateFailedUndone: 'Failed to recreate segment. Deletion was undone.',
        swapSegmentTypeErrorRecreateFailedReload: 'Segment was deleted but could not be recreated. Reload without saving to restore it.',
        swapSegmentTypeWarningRestoreAddress: 'Could not restore the segment address.',
        swapSegmentTypeWarningRestoreAttributes: 'Could not restore all segment attributes (direction, elevation, or lock).',
        swapSegmentTypeWarningRestoreHouseNumbers: 'Could not restore {count} house number(s).',
        swapSegmentTypeWarningReconnectJunctions: '{count} junction(s) could not be automatically reconnected.',
        swapSegmentTypeInfoPanning: 'Panning to load off-screen segment data...',
        copyCoordinatesToast: 'Map center coordinates copied to clipboard:\n{coords}',
        drawNewSegmentsTwoWayToast: 'New segments will be drawn as <b>two-way</b>.',
        drawNewSegmentsOneWayToast: 'New segments will be drawn as <b>one-way</b>.',
        drawNewSegmentsAllTurnsAllowedToast: 'New segments will be drawn with <b>all turns allowed</b>.',
        drawNewSegmentsNoTurnsAllowedToast: 'New segments will be drawn with <b>no turns allowed</b>.',
        compactModeEnabledToast: '<b>Compact mode</b> enabled.',
        compactModeDisabledToast: '<b>Compact mode</b> disabled.',
        addAltCityButtonText: 'Add alt city',
        removeStreetButtonText: 'Street',
        removeCityButtonText: 'City',
        removeAddressButtonText: 'Address',
        removeStreetButtonTooltip: 'Remove street name',
        removeCityButtonTooltip: 'Remove city name',
        removeAddressButtonTooltip: 'Remove street and city name',
        segmentHasStreetNameAndHouseNumbers: 'Cannot remove street name from a segment with house numbers'
    };

    const removeAddressButtonConfigs = [
        {
            checkboxId: 'csRemoveStreetNameCheckBox',
            settingName: 'removeStreetName',
            shortcutId: 'removeStreetShortcut',
            prefLabelKey: 'removeStreetButton',
            prefTooltipKey: 'removeStreetButtonTooltip',
            textKey: 'removeStreetButtonText',
            tooltipKey: 'removeStreetButtonTooltip',
            className: 'cs-remove-street-btn',
            removeStreet: true,
            removeCity: false
        },
        {
            checkboxId: 'csRemoveCityNameCheckBox',
            settingName: 'removeCityName',
            shortcutId: 'removeCityShortcut',
            prefLabelKey: 'removeCityButton',
            textKey: 'removeCityButtonText',
            tooltipKey: 'removeCityButtonTooltip',
            className: 'cs-remove-city-btn',
            removeStreet: false,
            removeCity: true
        },
        {
            checkboxId: 'csRemoveStreetAndCityNameCheckBox',
            settingName: 'removeStreetAndCityName',
            shortcutId: 'removeAddressShortcut',
            prefLabelKey: 'removeAddressButton',
            textKey: 'removeAddressButtonText',
            tooltipKey: 'removeAddressButtonTooltip',
            className: 'cs-remove-address-btn',
            removeStreet: true,
            removeCity: true
        }
    ];

    /* eslint-enable object-curly-newline */
    let _settings = {};
    let trans; // Translation object
    let roadTypeNamesById = new Map();
    let swapPedestrianPermitted = false;

    function latestAsync(compute, render) {
        let latest = 0;
        return async (...args) => {
            const run = ++latest;
            const data = await compute(...args);
            if (run === latest && data != null) {
                render(data);
            }
        };
    }

    function logDebug(message) {
        console.debug('ClickSaver:', message);
    }

    function logError(message, ...args) {
        console.error(`${scriptName}:`, message, ...args);
    }

    async function isSwapPedestrianPermitted() {
        const userInfo = await sdk.State.getUserInfo();
        const rank = userInfo.rank + 1;
        return rank >= 4 || (rank === 3 && userInfo.isAreaManager);
    }

    function readSettingsFromStorage() {
        try {
            return JSON.parse(localStorage.getItem(settingsStoreName)) ?? {};
        } catch (ex) {
            logError('Stored settings are corrupted. Using defaults.', ex);
            return {};
        }
    }

    function loadSettingsFromStorage() {
        const loadedSettings = readSettingsFromStorage();
        const defaultSettings = {
            roadButtons: true,
            roadTypeButtons: ['St', 'PS', 'mH', 'MH', 'Fw', 'Rmp', 'PLR', 'PR', 'PB'],
            ...Object.fromEntries(defaultAddressRoadTypes.map(rt => [`setNew${rt}City`, roadTypeDropdownOption.DEFAULT])),
            addAltCityButton: true,
            addSwapPedestrianButton: false,
            useOldRoadColors: false,
            warnOnPedestrianTypeSwap: true,
            addCompactColors: true,
            addSwapPrimaryNameButton: false,
            swapWholeAddress: false,
            hideUncheckedRoadTypeButtons: false,
            addRemoveAddressButton: false,
            removeStreetName: false,
            removeCityName: false,
            removeStreetAndCityName: false,
            shortcuts: {}
        };
        _settings = { ...defaultSettings, ...loadedSettings };
        _settings.roadTypeButtons = Array.isArray(_settings.roadTypeButtons)
            ? _settings.roadTypeButtons.filter(rtb => Object.hasOwn(roadTypeSettings, rtb))
            : [...defaultSettings.roadTypeButtons];

        $('.csSettingsControl').each(function syncSettingsControl() {
            const $this = $(this);
            const settingName = $this.data('setting-name');
            if (settingName === 'roadType') {
                const checked = _settings.roadTypeButtons.includes($this.data('road-type'));
                $this.prop('checked', checked);
                $this.siblings('.csDropdownContainer').toggle(checked);
            } else if (this.tagName === 'SELECT') {
                $this.val(_settings[settingName]);
            } else {
                $this.prop('checked', Boolean(_settings[settingName]));
            }
        });

        updateSettingsPanelVisibility();
    }

    async function saveSettingsToStorage() {
        const shortcuts = await sdk.Shortcuts.getAllShortcuts();
        _settings.shortcuts = Object.fromEntries(shortcuts.map(shortcut => [shortcut.shortcutId, shortcut.shortcutKeys]));
        writeSettingsToStorage();
    }

    function writeSettingsToStorage() {
        const settings = {
            ..._settings,
            roadTypeButtons: Object.keys(roadTypeSettings).filter(roadTypeAbbr => _settings.roadTypeButtons.includes(roadTypeAbbr))
        };
        localStorage.setItem(settingsStoreName, JSON.stringify(settings));
        logDebug('Settings saved');
    }

    const pedestrianRoadTypes = new Set(
        Object.values(roadTypeSettings)
            .filter(roadType => roadType.category === 'pedestrian')
            .map(roadType => roadType.id)
    );

    function isPedestrianTypeSegment(segment) {
        return pedestrianRoadTypes.has(segment.roadType);
    }

    async function getConnectedSegmentIDs(segmentId) {
        const [forward, reverse] = await Promise.all([
            Promise.resolve(sdk.DataModel.Segments.getConnectedSegments({ segmentId, reverseDirection: false })),
            Promise.resolve(sdk.DataModel.Segments.getConnectedSegments({ segmentId, reverseDirection: true }))
        ]);
        return [...forward, ...reverse].map(segment => segment.id);
    }

    async function getFirstConnectedSegmentAddress(segmentId) {
        const visited = new Set([segmentId]);
        const segmentIDsToSearch = [segmentId];
        while (segmentIDsToSearch.length > 0) {
            const startSegmentID = segmentIDsToSearch.pop();
            const unvisitedIds = [...new Set(await getConnectedSegmentIDs(startSegmentID))]
                .filter(id => !visited.has(id));
            unvisitedIds.forEach(id => {
                visited.add(id);
                segmentIDsToSearch.push(id);
            });
            const connectedAddresses = await getAddresses(unvisitedIds);
            const firstAddress = connectedAddresses.find(address => address && !address.isEmpty);
            if (firstAddress) return firstAddress;
        }
        return null;
    }

    async function setStreetAndCity(setCity, segmentIds) {
        const addresses = await getAddresses(segmentIds);
        const emptySegmentIds = segmentIds.filter((_, index) => addresses[index]?.isEmpty);
        await Promise.all(emptySegmentIds.map(async segmentId => {
            const addr = await getFirstConnectedSegmentAddress(segmentId);
            if (!addr) {
                return;
            }
            await sdk.DataModel.Segments.updateAddress({
                segmentId,
                addressData: {
                    cityName: setCity && !addr.city?.isEmpty ? addr.city.name : '',
                    streetName: '',
                    countryId: addr.country?.id,
                    stateId: addr.state?.id
                }
            });
        }));
    }

    class WaitForElementError extends Error { }

    function waitFor(getter, errorMessage) {
        return new Promise((resolve, reject) => {
            function checkIt(tries = 0) {
                const result = getter();
                if (result) {
                    resolve(result);
                    return;
                }
                if (tries < 150) { // try for about 3 seconds
                    setTimeout(checkIt, 20, tries + 1);
                } else {
                    reject(new WaitForElementError(errorMessage));
                }
            }
            checkIt();
        });
    }

    function waitForElem(selector) {
        return waitFor(
            () => document.querySelector(selector),
            `Element was not found within 3 seconds: ${selector}`
        );
    }

    async function waitForShadowElem(parentElemSelector, shadowElemSelector) {
        const parentElem = await waitForElem(parentElemSelector);
        return waitFor(
            () => parentElem.shadowRoot?.querySelector(shadowElemSelector),
            `Shadow element was not found within 3 seconds: ${shadowElemSelector}`
        );
    }

    const addRoadTypeButtons = latestAsync(
        async () => {
            if (!$(roadTypeDropdownSelector).length || !_settings.roadButtons) {
                return { segment: null };
            }
            const segmentId = (await getSelectedSegments())?.[0];
            if (segmentId == null) {
                return null;
            }
            const segment = await sdk.DataModel.Segments.getById({ segmentId });
            return segment ? { segment } : null;
        },
        ({ segment }) => {
            $('#csRoadTypeButtonsContainer').remove();
            if (!segment) {
                return;
            }
            const $dropDown = $(roadTypeDropdownSelector);
            if (!$dropDown.length) {
                return;
            }
            const isDisabled = Boolean($dropDown.find('wz-select')[0]?.disabled)
                || $dropDown[0].getAttribute('disabled') === 'true';
            if (isDisabled) {
                return;
            }
            const isPed = isPedestrianTypeSegment(segment);
            const categories = isPed
                ? [['pedestrian', 'csPedestrianButtonContainer']]
                : [
                    ['streets', 'csStreetButtonContainer'],
                    ['highways', 'csHighwayButtonContainer'],
                    ['otherDrivable', 'csOtherDrivableButtonContainer'],
                    ['nonDrivable', 'csNonDrivableButtonContainer']
                ];
            const divs = Object.fromEntries(
                categories.map(([category, id]) => [category, $('<div>', { id, class: 'cs-rt-buttons-group' })])
            );
            Object.entries(roadTypeSettings).forEach(([roadTypeKey, roadTypeSetting]) => {
                if (_settings.roadTypeButtons.includes(roadTypeKey) && Object.hasOwn(divs, roadTypeSetting.category)) {
                    divs[roadTypeSetting.category].append(
                        $('<button>', {
                            type: 'button',
                            class: `cs-rt-button cs-rt-button-${roadTypeKey}`,
                            title: roadTypeNamesById.get(roadTypeSetting.id) ?? ''
                        })
                            .text(trans.roadTypeButtons[roadTypeKey].text)
                            .on('click', () => {
                                runAsync(() => onRoadTypeButtonClick(roadTypeSetting.id));
                            })
                    );
                }
            });
            const $container = $('<div>', { id: 'csRoadTypeButtonsContainer', class: 'cs-rt-buttons-container' })
                .append(Object.values(divs));
            $dropDown.before($container);
        }
    );

    async function applyDefaultAddressForRoadType(roadType, segmentIds) {
        const roadTypeAbbr = defaultAddressRoadTypes.find(rt => roadTypeSettings[rt].id === roadType);
        if (!roadTypeAbbr || !_settings.roadTypeButtons.includes(roadTypeAbbr)) {
            return;
        }
        const setting = _settings[`setNew${roadTypeAbbr}City`];
        if (!setting || setting === roadTypeDropdownOption.DEFAULT) {
            return;
        }
        await setStreetAndCity(setting === roadTypeDropdownOption.CONNECTED_CITY, segmentIds);
    }

    async function onRoadTypeButtonClick(roadType) {
        const segmentIds = await getSelectedSegments();
        const segments = await getSegments(segmentIds);

        // Check for same roadType is necessary to prevent an error.
        await Promise.all(
            segments
                .filter(s => s.roadType !== roadType)
                .map(async segment => sdk.DataModel.Segments.updateSegment({ segmentId: segment.id, roadType }))
        );

        await applyDefaultAddressForRoadType(roadType, segmentIds);
    }

    // Function to add an event listener to the chip select for the road type in compact mode
    function addCompactRoadTypeChangeEvents() {
        const chipSelect = document.querySelector(roadTypeChipSelector);
        if (!chipSelect || chipSelect.dataset.csChipListenerAttached) {
            return;
        }
        chipSelect.dataset.csChipListenerAttached = 'true';
        chipSelect.addEventListener('chipSelected', evt => {
            if (_settings.roadButtons || _settings.hideUncheckedRoadTypeButtons) {
                runAsync(async () => {
                    const segmentIds = await getSelectedSegments();
                    await applyDefaultAddressForRoadType(Number(evt.detail.value), segmentIds);
                });
            }
        });
    }

    // Function to add road type colors to the chips in compact mode
    function addCompactRoadTypeColors() {
        const chipSelect = document.querySelector(roadTypeChipSelector);
        if (!chipSelect) {
            return;
        }
        const compactColorsEnabled = Boolean(_settings.addCompactColors);

        chipSelect.querySelectorAll('wz-checkable-chip').forEach(chip => {
            const chipValue = chip.getAttribute('value') ?? chip.value;
            if (chipValue === 'MIXED' || chip.hasAttribute('disabled') || chip.disabled) {
                return;
            }

            // Suppress WME's width-changing inline checkmark when compact colors are enabled
            chip.showCheckIconWhenChecked = !compactColorsEnabled;

            const parent = chip.parentElement;
            if (!parent || parent === chipSelect) {
                return;
            }

            parent.classList.toggle('cs-chip-wrapper', compactColorsEnabled);
            const existingBadge = parent.querySelector(':scope > .cs-chip-check-badge');
            if (!compactColorsEnabled) {
                existingBadge?.remove();
            } else if (!existingBadge) {
                const badge = document.createElement('span');
                badge.className = 'cs-chip-check-badge';
                badge.setAttribute('aria-hidden', 'true');
                badge.innerHTML = '<i class="w-icon w-icon-checkmark"></i>';
                parent.appendChild(badge);
            }
        });
    }

    const addSwapPrimaryNameButton = latestAsync(
        async () => {
            if (!_settings.addSwapPrimaryNameButton) {
                return { primaryAddress: null };
            }

            const selection = await getSelectedSegments();
            if (!selection?.length) {
                return null;
            }

            const [addresses, canEdit] = await Promise.all([
                getAddresses(selection),
                hasSegmentsPermission(selection, 'EDIT_PROPERTIES')
            ]);
            if (addresses.some(addr => !addr)) {
                return null;
            }
            const primaryAddress = addresses[0];
            if (!canEdit || !primaryAddress?.street?.name || !primaryAddress?.altStreets?.length) {
                return { primaryAddress: null };
            }
            if (!arePrimaryStreetsEqual(addresses) || !areAltStreetsEqual(addresses)) {
                return { primaryAddress: null };
            }

            try {
                await waitForElem('span.alt-street-preview');
            } catch (ex) {
                if (ex instanceof WaitForElementError) {
                    return null;
                }
                throw ex;
            }

            return { primaryAddress };
        },
        ({ primaryAddress }) => {
            const btnClass = 'cs-swap-primary-name-btn';
            if (!primaryAddress) {
                $(`.alt-streets-control .${btnClass}`).remove();
                return;
            }

            const altStreetNamesById = new Map(
                (primaryAddress.altStreets ?? [])
                    .filter(alt => alt?.street?.id != null)
                    .map(alt => [alt.street.id, alt.street.name])
            );
            const altStreetSpans = $('span.alt-street-preview').toArray();

            altStreetSpans.forEach(altStreetSpan => {
                const $span = $(altStreetSpan);
                const streetId = Number($span.attr('data-id'));
                const swappingIconElement = $span.find(`.${btnClass}`);
                if (!altStreetNamesById.has(streetId) || primaryAddress.street?.name === altStreetNamesById.get(streetId)) {
                    swappingIconElement.remove();
                    return;
                }

                if (swappingIconElement.length > 0) {
                    return;
                }

                const swapStreetNameButton = $('<i>', {
                    class: `w-icon w-icon-arrow-up alt-edit-button ${btnClass}`,
                    role: 'button',
                    tabindex: '0',
                    title: trans.prefs.showSwapStreetNamesButton,
                    'aria-label': trans.prefs.showSwapStreetNamesButton
                });

                $span.append(swapStreetNameButton);
                const triggerSwap = () => {
                    runAsync(() => onSwapStreetNamesClick(streetId));
                };
                swapStreetNameButton
                    .on('click', triggerSwap)
                    .on('keydown', evt => {
                        if (evt.key === 'Enter' || evt.key === ' ') {
                            evt.preventDefault();
                            triggerSwap();
                        }
                    });
            });
        }
    );

    async function onSwapStreetNamesClick(selectedStreetId) {
        const selectedSegments = await getSelectedSegments();
        if (!selectedSegments?.length) {
            return;
        }
        const currentPrimaryStreet = await sdk.DataModel.Segments.getAddress({ segmentId: selectedSegments[0] });
        const currentAltStreets = currentPrimaryStreet.altStreets.map(street => street.street);
        const newPrimary = currentAltStreets
            .find(street => street.id === selectedStreetId);
        if (!newPrimary || !currentPrimaryStreet.street || !currentPrimaryStreet.city) {
            return;
        }

        const changeWithCityName = Boolean(_settings.swapWholeAddress);

        const [newPrimaryStreet, primaryToAltStreet] = await Promise.all([
            getOrCreateStreet(
                newPrimary.name,
                changeWithCityName ? newPrimary.cityId : currentPrimaryStreet.city.id
            ),
            getOrCreateStreet(
                currentPrimaryStreet.street.name,
                changeWithCityName ? currentPrimaryStreet.city.id : newPrimary.cityId
            )
        ]);

        const newAltStreetsIds = [
            ...currentAltStreets.map(alt => alt.id)
                .filter(id => id !== selectedStreetId),
            primaryToAltStreet.id
        ];
        await Promise.all(
            selectedSegments.map(async segmentId => sdk.DataModel.Segments.updateAddress({
                segmentId,
                addressData: {
                    primaryStreetId: newPrimaryStreet.id,
                    alternateStreetIds: newAltStreetsIds
                }
            }))
        );
    }

    const updateAddressButtons = latestAsync(
        async () => {
            if (!$(addressEditSelector).length) {
                return null;
            }
            let enabledRemoveConfigs = [];
            if (_settings.addRemoveAddressButton) {
                enabledRemoveConfigs = removeAddressButtonConfigs.filter(config => _settings[config.settingName]);
            }
            const showAltCity = Boolean(_settings.addAltCityButton);
            let selectedSegmentIds = [];
            if (enabledRemoveConfigs.length || showAltCity) {
                selectedSegmentIds = await getSelectedSegments();
            }
            if (!selectedSegmentIds.length) {
                return { removeButtons: [], showAltCity: false, hasHouseNumbers: false, primaryStreetsEqual: false };
            }

            const canEditPromise = enabledRemoveConfigs.length
                ? hasSegmentsPermission(selectedSegmentIds, 'EDIT_PROPERTIES')
                : Promise.resolve(false);
            const hasHouseNumbersPromise = enabledRemoveConfigs.some(config => config.removeStreet)
                ? hasAnyHouseNumbers(selectedSegmentIds)
                : Promise.resolve(false);
            let primaryStreetsEqualPromise = Promise.resolve(false);
            if (showAltCity) {
                primaryStreetsEqualPromise = selectedSegmentIds.length <= 1
                    ? Promise.resolve(true)
                    : getAddresses(selectedSegmentIds).then(arePrimaryStreetsEqual);
            }

            const [canEditAddress, hasHouseNumbers, primaryStreetsEqual] = await Promise.all([
                canEditPromise,
                hasHouseNumbersPromise,
                primaryStreetsEqualPromise
            ]);

            return {
                removeButtons: canEditAddress ? enabledRemoveConfigs : [],
                showAltCity,
                hasHouseNumbers,
                primaryStreetsEqual
            };
        },
        ({ removeButtons, showAltCity, hasHouseNumbers, primaryStreetsEqual }) => {
            const $addressEdit = $(addressEditSelector);
            if (!$addressEdit.length) {
                return;
            }

            const renderAltCity = showAltCity && primaryStreetsEqual;
            if (!removeButtons.length && !renderAltCity) {
                const $existing = clearAddressButtons($addressEdit.prev('#csAddressButtonContainer'));
                if ($existing.hasClass('cs-address-btn-container--compact')) {
                    $existing.remove();
                }
                return;
            }

            const $container = createSharedAddressButtonContainer($addressEdit);
            if (showAltCity) {
                $container.append(createAddAltCityButton({ hidden: !primaryStreetsEqual }));
            }

            if (removeButtons.length) {
                const $removeGroup = $('<span>', { class: 'cs-address-remove-group' });
                removeButtons.forEach(config => $removeGroup.append(createRemoveAddressButton(config, hasHouseNumbers)));
                $container.append($removeGroup);
            }
        }
    );

    function clearAddressButtons($container) {
        $container.children('.cs-address-btn, .cs-address-remove-group').remove();
        return $container;
    }

    function createSharedAddressButtonContainer($addressEdit) {
        const $existing = $addressEdit.prev('#csAddressButtonContainer');
        if ($existing.length) {
            return clearAddressButtons($existing);
        }

        const $wzLabel = $addressEdit.prev('wz-label');
        const $container = $('<div>', { id: 'csAddressButtonContainer' });
        const hasVisibleLabel = $wzLabel.length > 0 && $wzLabel.css('display') !== 'none';

        if (hasVisibleLabel) {
            $container.append($wzLabel);
        } else {
            $container.addClass('cs-address-btn-container--compact');
        }

        $addressEdit.before($container);
        return $container;
    }

    function createRemoveAddressButton({ textKey, tooltipKey, className, removeStreet, removeCity }, hasHouseNumbers) {
        const disabled = removeStreet && hasHouseNumbers;
        const title = disabled ? trans.segmentHasStreetNameAndHouseNumbers : trans[tooltipKey];
        const $btn = createAddressActionButton({
            text: trans[textKey],
            onClick: () => onRemoveAddressButton({ removeStreet, removeCity }),
            className,
            iconClass: 'w-icon-x',
            attrs: disabled ? { disabled: true } : { title }
        });
        return disabled ? $('<span>', { class: 'cs-address-btn-wrap', title }).append($btn) : $btn;
    }

    async function hasAnyHouseNumbers(segmentIds) {
        const segments = await getSegments(segmentIds);
        return segments.some(segment => segment.hasHouseNumbers);
    }

    async function onRemoveAddressButton({ removeStreet, removeCity }) {
        const selectedSegmentIds = await getSelectedSegments();
        if (!selectedSegmentIds.length) {
            return;
        }

        const [canEdit, hasHouseNumbers] = await Promise.all([
            hasSegmentsPermission(selectedSegmentIds, 'EDIT_PROPERTIES'),
            removeStreet ? hasAnyHouseNumbers(selectedSegmentIds) : Promise.resolve(false)
        ]);
        if (!canEdit) {
            return;
        }
        if (hasHouseNumbers) {
            WazeWrap.Alerts.warning(scriptName, trans.segmentHasStreetNameAndHouseNumbers);
            return;
        }

        const addresses = await getAddresses(selectedSegmentIds);
        const updates = selectedSegmentIds.flatMap((segmentId, index) => {
            const address = addresses[index];
            if (!address) {
                return [];
            }
            const currentStreetName = address.street?.name ?? '';
            const currentCityName = address.city?.name ?? '';
            const streetName = removeStreet ? '' : currentStreetName;
            const cityName = removeCity ? '' : currentCityName;

            if (streetName === currentStreetName && cityName === currentCityName) {
                return [];
            }

            return [{
                segmentId,
                addressData: {
                    cityName,
                    streetName,
                    stateId: address.state?.id,
                    countryId: address.country?.id
                }
            }];
        });

        await Promise.all(updates.map(async update => sdk.DataModel.Segments.updateAddress(update)));
    }

    function createAddAltCityButton({ hidden = false } = {}) {
        let className = 'cs-add-alt-city-btn';
        let attrs = {};
        if (hidden) {
            className += ' cs-add-alt-city-btn--hidden';
            attrs = { 'aria-hidden': 'true', tabindex: '-1', disabled: true };
        }
        return createAddressActionButton({
            text: trans.addAltCityButtonText,
            onClick: onAddAltCityButtonClick,
            className,
            attrs
        });
    }

    function createAddressActionButton({ text, onClick, className = '', iconClass = '', attrs = {} }) {
        const $btn = $('<wz-button>')
            .addClass(`cs-address-btn ${className}`.trim())
            .attr({
                size: 'sm',
                color: 'text',
                ...attrs
            });
        if (iconClass) {
            $btn.append(
                $('<i>', { class: `w-icon ${iconClass} cs-address-btn-icon`, 'aria-hidden': 'true' }),
                $('<span>').text(text)
            );
        } else {
            $btn.text(text);
        }
        if (!attrs.disabled) {
            $btn.on('click', () => runAsync(onClick));
        }
        return $btn;
    }

    async function onAddAltCityButtonClick() {
        const addAltBtn = document.querySelector('wz-button.add-alt-street-btn:not([disabled])');
        if (!addAltBtn || addAltBtn.disabled) {
            return;
        }
        const selectedSegmentIds = await getSelectedSegments();
        if (!selectedSegmentIds.length) {
            return;
        }
        const addresses = await getAddresses(selectedSegmentIds);
        if (!arePrimaryStreetsEqual(addresses)) {
            return;
        }

        addAltBtn.click();

        // Set the street name field
        const streetInput = await waitForShadowElem('wz-autocomplete.alt-street-name', 'wz-text-input');
        streetInput.focus();
        streetInput.value = addresses[0]?.street?.name ?? '';

        // Clear the city name field
        const cityInput = await waitForShadowElem('wz-autocomplete.alt-city-name', 'wz-text-input');
        cityInput.focus();
        cityInput.value = null;
    }

    const MIN_SWAP_ZOOM = 16;

    function isPointInExtent([lon, lat], extent) {
        const [left, bottom, right, top] = extent;
        return lon >= left && lon <= right
            && lat >= bottom && lat <= top;
    }

    function getBounds(points) {
        const lons = points.map(([lon]) => lon);
        const lats = points.map(([, lat]) => lat);
        return {
            minLon: Math.min(...lons),
            maxLon: Math.max(...lons),
            minLat: Math.min(...lats),
            maxLat: Math.max(...lats)
        };
    }

    async function moveMapAndWait(lonLat, zoomLevel, until = null) {
        let timer;
        let unbind;
        try {
            const loadPromise = new Promise(resolve => {
                const onDataLoaded = async () => {
                    if (!until || await until()) {
                        resolve();
                    }
                };
                unbind = sdk.Events.on({
                    eventName: 'wme-map-data-loaded',
                    eventHandler: () => runAsync(onDataLoaded)
                });
                // Safety fallback: WME does not fire wme-map-data-loaded if tiles are already cached.
                timer = setTimeout(resolve, 3000);
            });
            await sdk.Map.setMapCenter({ lonLat, zoomLevel });
            if (until && await until()) {
                return;
            }
            await loadPromise;
        } finally {
            clearTimeout(timer);
            unbind?.();
        }
    }

    function createSwapViewport() {
        let originalView = null;

        async function move(lonLat, zoomLevel, currentZoom, until = null) {
            if (!originalView) {
                originalView = { lonLat: await sdk.Map.getMapCenter(), zoomLevel: currentZoom };
                showInfoAlert(trans.swapSegmentTypeInfoPanning);
            }
            await moveMapAndWait(lonLat, zoomLevel, until);
        }

        async function fitSegments(segments) {
            const points = segments.flatMap(segment => segment.geometry.coordinates);
            const extent = await sdk.Map.getMapExtent();
            if (points.every(point => isPointInExtent(point, extent))) {
                return;
            }

            const currentZoom = await sdk.Map.getZoomLevel();
            const { minLon, maxLon, minLat, maxLat } = getBounds(points);
            const [left, bottom, right, top] = extent;
            const maxRatio = Math.max(
                (maxLon - minLon) / (right - left),
                (maxLat - minLat) / (top - bottom)
            );
            // Leave 25% breathing room so endpoint neighbor junctions also load inside the viewport.
            const targetZoom = currentZoom - Math.max(0, Math.ceil(Math.log2(maxRatio * 1.25)));
            const hasEndpoints = segments.some(segment => segment.fromNodeId != null || segment.toNodeId != null);
            if (hasEndpoints && targetZoom < MIN_SWAP_ZOOM) {
                return;
            }

            const targetCenter = { lon: (minLon + maxLon) / 2, lat: (minLat + maxLat) / 2 };
            await move(targetCenter, Math.max(MIN_SWAP_ZOOM, targetZoom), currentZoom);
        }

        async function loadAt(point, until) {
            const extent = await sdk.Map.getMapExtent();
            if (isPointInExtent(point.coordinates, extent) && await until()) {
                return;
            }
            const currentZoom = await sdk.Map.getZoomLevel();
            const [lon, lat] = point.coordinates;
            await move({ lon, lat }, Math.max(MIN_SWAP_ZOOM, currentZoom), currentZoom, until);
        }

        async function restore() {
            if (originalView) {
                await sdk.Map.setMapCenter(originalView);
            }
        }

        return { fitSegments, loadAt, restore };
    }

    function isSameRoadCategory(segments) {
        if (!segments.length) {
            return false;
        }
        const firstIsPedestrian = isPedestrianTypeSegment(segments[0]);
        return segments.every(segment => isPedestrianTypeSegment(segment) === firstIsPedestrian);
    }

    async function confirmPedestrianSwap() {
        if (!_settings.warnOnPedestrianTypeSwap) {
            return true;
        }
        // The warning text says it is shown only once, so clear the flag even if the user cancels.
        _settings.warnOnPedestrianTypeSwap = false;
        await saveSettingsToStorage();
        return confirm(trans.swapSegmentTypeWarning);
    }

    async function validateSegmentForSwap(segment, junctionBoxSegmentIds, pathSegmentIds) {
        if (segment.hasClosures) {
            return trans.swapSegmentTypeErrorClosures;
        }
        if (pathSegmentIds.has(segment.id)) {
            return trans.swapSegmentTypeErrorPaths;
        }
        if (junctionBoxSegmentIds.has(segment.id)
            || await sdk.DataModel.Segments.isContainedInBigJunction({ segmentId: segment.id })) {
            return trans.swapSegmentTypeErrorJunctionBox;
        }
        const canDelete = await sdk.DataModel.Segments.hasPermissions({
            segmentId: segment.id,
            permission: 'DELETE'
        });
        if (!canDelete) {
            return trans.swapSegmentTypeErrorDeletePermission;
        }
        return null;
    }

    async function validateSegmentsForSwap(segments) {
        if (!isSameRoadCategory(segments)) {
            return trans.swapSegmentTypeErrorMixedSelection;
        }
        const junctionBoxSegmentIds = new Set();
        const pathSegmentIds = new Set();
        for (const turn of await sdk.DataModel.Turns.getAll()) {
            if (turn.isJunctionBoxTurn) {
                junctionBoxSegmentIds.add(turn.fromSegmentId);
                junctionBoxSegmentIds.add(turn.toSegmentId);
            }
            if (turn.isPathTurn) {
                pathSegmentIds.add(turn.fromSegmentId);
                pathSegmentIds.add(turn.toSegmentId);
                for (const segId of turn.segmentPath ?? []) {
                    pathSegmentIds.add(segId);
                }
            }
        }
        const errors = await Promise.all(
            segments.map(segment => validateSegmentForSwap(segment, junctionBoxSegmentIds, pathSegmentIds))
        );
        return errors.find(Boolean) ?? null;
    }

    function collectEndpointCandidates(segments) {
        const endpointCandidates = new Map();
        for (const segment of segments) {
            const { fromNodeId, toNodeId, geometry } = segment;
            if (fromNodeId != null && !endpointCandidates.has(fromNodeId)) {
                endpointCandidates.set(fromNodeId, { type: 'Point', coordinates: geometry.coordinates[0] });
            }
            if (toNodeId != null && !endpointCandidates.has(toNodeId)) {
                endpointCandidates.set(toNodeId, { type: 'Point', coordinates: geometry.coordinates.at(-1) });
            }
        }
        return endpointCandidates;
    }

    async function captureEndpointJunction(nodeId, fallbackPoint, selectedIdSet, loadAt) {
        let node = await sdk.DataModel.Nodes.getById({ nodeId });
        if (!node) {
            await loadAt(fallbackPoint, () => sdk.DataModel.Nodes.getById({ nodeId }));
            node = await sdk.DataModel.Nodes.getById({ nodeId });
        }
        if (!node) {
            return { loaded: false, junction: null };
        }

        const selectedSegIds = node.connectedSegmentIds.filter(segId => selectedIdSet.has(segId));
        const externalNeighborIds = node.connectedSegmentIds.filter(segId => !selectedIdSet.has(segId));
        if (externalNeighborIds.length > 0) {
            // Load all neighbors at this node before deleteSegment runs; modifying a partial
            // off-screen node pins it as partial in WME and causes connectSegments to fail.
            await loadAt(
                node.geometry,
                async () => (await getSegments(externalNeighborIds)).length === externalNeighborIds.length
            );
        }
        const junction = (externalNeighborIds.length > 0 || selectedSegIds.length >= 2)
            ? { point: node.geometry, externalNeighborIds, selectedSegIds }
            : null;
        return { loaded: true, junction };
    }

    async function captureSwapPlan(segments, loadAt) {
        const savedWithHnIds = segments
            .filter(segment => segment.id > 0 && segment.hasHouseNumbers)
            .map(segment => segment.id);
        const allHouseNumbers = savedWithHnIds.length > 0
            ? await sdk.DataModel.HouseNumbers.fetchHouseNumbers({ segmentIds: savedWithHnIds })
            : [];
        const houseNumbersBySegmentId = Map.groupBy(allHouseNumbers, houseNumber => houseNumber.segmentId);

        const selectedIdSet = new Set(segments.map(segment => segment.id));
        const endpointCandidates = collectEndpointCandidates(segments);
        const junctions = [];
        let unloadedNodeCount = 0;

        for (const [nodeId, fallbackPoint] of endpointCandidates) {
            const { loaded, junction } = await captureEndpointJunction(nodeId, fallbackPoint, selectedIdSet, loadAt);
            if (!loaded) {
                unloadedNodeCount += 1;
            } else if (junction) {
                junctions.push(junction);
            }
        }

        const snapshots = segments.map(segment => ({
            ...segment,
            houseNumbers: houseNumbersBySegmentId.get(segment.id) ?? []
        }));

        return { snapshots, junctions, unloadedNodeCount };
    }

    async function undoStepsCount(steps) {
        for (let i = 0; i < steps; i += 1) {
            if (!(await errorHandler(() => sdk.Editing.undo()))) {
                return false;
            }
        }
        return true;
    }

    async function replaceSegments(snapshots, roadType) {
        let undoSteps = 0;

        for (const snapshot of snapshots) {
            const deleted = await errorHandler(() => sdk.DataModel.Segments.deleteSegment({ segmentId: snapshot.id }));
            if (!deleted) {
                if (undoSteps === 0) {
                    return { idMap: null, error: trans.swapSegmentTypeErrorDeleteFailed };
                }
                const rolledBack = await undoStepsCount(undoSteps);
                return {
                    idMap: null,
                    error: rolledBack
                        ? trans.swapSegmentTypeErrorDeleteFailedUndone
                        : trans.swapSegmentTypeErrorDeleteFailedReload
                };
            }
            undoSteps += 1;
        }

        const idMap = new Map();
        for (const snapshot of snapshots) {
            let segmentId = null;
            const added = await errorHandler(async () => {
                segmentId = await sdk.DataModel.Segments.addSegment({
                    geometry: snapshot.geometry,
                    roadType
                });
            });
            if (!added) {
                const undone = await undoStepsCount(undoSteps);
                return {
                    idMap: null,
                    error: undone
                        ? trans.swapSegmentTypeErrorRecreateFailedUndone
                        : trans.swapSegmentTypeErrorRecreateFailedReload
                };
            }
            idMap.set(snapshot.id, segmentId);
            undoSteps += 1;
        }

        return { idMap, error: null };
    }

    async function restoreAddressFromSnapshot(newSegmentId, snapshot) {
        if (snapshot.primaryStreetId == null) {
            return;
        }
        await sdk.DataModel.Segments.updateAddress({
            segmentId: newSegmentId,
            addressData: {
                primaryStreetId: snapshot.primaryStreetId,
                ...(snapshot.alternateStreetIds?.length ? { alternateStreetIds: snapshot.alternateStreetIds } : {})
            }
        });
    }

    async function restoreAttributesFromSnapshot(newSegmentId, snapshot) {
        const newSegment = await sdk.DataModel.Segments.getById({ segmentId: newSegmentId });
        const updates = {};
        if (newSegment?.isDrivable && !newSegment.isTwoWay) {
            updates.direction = 'TWO_WAY';
        }
        if (snapshot.elevationLevel && snapshot.elevationLevel !== newSegment?.elevationLevel) {
            updates.elevationLevel = snapshot.elevationLevel;
        }
        if (snapshot.lockRank > 0 && snapshot.lockRank !== newSegment?.lockRank) {
            updates.lockRank = snapshot.lockRank;
        }
        if (Object.keys(updates).length > 0) {
            await sdk.DataModel.Segments.updateSegment({ segmentId: newSegmentId, ...updates });
        }
    }

    async function restoreSegmentFromSnapshot(snapshot, newSegmentId) {
        const [addressRestored, attributesRestored] = await Promise.all([
            errorHandler(() => restoreAddressFromSnapshot(newSegmentId, snapshot)),
            errorHandler(() => restoreAttributesFromSnapshot(newSegmentId, snapshot))
        ]);
        const houseNumberResults = await Promise.all(
            snapshot.houseNumbers.map(houseNumber => errorHandler(() => sdk.DataModel.HouseNumbers.addHouseNumber({
                number: houseNumber.number,
                point: houseNumber.geometry,
                segmentId: newSegmentId
            })))
        );
        return {
            addressFailed: !addressRestored,
            attributeFailed: !attributesRestored,
            failedHouseNumbers: houseNumberResults.filter(added => !added).length
        };
    }

    async function restoreSegmentsFromSnapshots(snapshots, idMap) {
        const results = await Promise.all(
            snapshots.map(snapshot => restoreSegmentFromSnapshot(snapshot, idMap.get(snapshot.id)))
        );
        const hasAddressFailure = results.some(result => result.addressFailed);
        const hasAttributeFailure = results.some(result => result.attributeFailed);
        const failedHouseNumbers = results.reduce((sum, result) => sum + result.failedHouseNumbers, 0);

        const warnings = [];
        if (hasAddressFailure) {
            warnings.push(trans.swapSegmentTypeWarningRestoreAddress);
        }
        if (hasAttributeFailure) {
            warnings.push(trans.swapSegmentTypeWarningRestoreAttributes);
        }
        if (failedHouseNumbers > 0) {
            warnings.push(trans.swapSegmentTypeWarningRestoreHouseNumbers.replace('{count}', failedHouseNumbers));
        }
        return warnings;
    }

    async function connectSegmentToAnyAnchor(targetId, anchors, point) {
        for (const anchorId of anchors) {
            const connected = await errorHandler(() => sdk.DataModel.Segments.connectSegments({
                segmentIds: [targetId, anchorId],
                point
            }));
            if (connected) {
                return true;
            }
        }
        return false;
    }

    async function reconnectJunction({ point, externalNeighborIds, selectedSegIds }, idMap, loadAt) {
        const newSelectedIds = selectedSegIds.map(oldId => idMap.get(oldId));

        let anchors;
        let targets;
        if (externalNeighborIds.length > 0) {
            await loadAt(point, async () => (await getSegments(externalNeighborIds)).length > 0);
            anchors = (await getSegments(externalNeighborIds)).map(segment => segment.id);
            targets = newSelectedIds;
        } else {
            anchors = [newSelectedIds[0]];
            targets = newSelectedIds.slice(1);
        }

        let allConnected = true;
        for (const targetId of targets) {
            if (!(await connectSegmentToAnyAnchor(targetId, anchors, point))) {
                allConnected = false;
            }
        }
        return allConnected;
    }

    async function reconnectJunctions(junctions, idMap, loadAt) {
        let failedJunctionCount = 0;

        // Visit the most recently loaded boundary junction first to avoid an extra pan on long segments.
        for (const junction of [...junctions].reverse()) {
            if (!(await reconnectJunction(junction, idMap, loadAt))) {
                failedJunctionCount += 1;
            }
        }

        return failedJunctionCount;
    }

    const addSwapPedestrianButton = latestAsync(
        async () => {
            if (!$(roadTypeLabelSelector).length) {
                return null;
            }
            if (!swapPedestrianPermitted || !_settings.addSwapPedestrianButton) {
                return { show: false };
            }
            const selectedSegmentIds = await getSelectedSegments();
            if (!selectedSegmentIds?.length) {
                return { show: false };
            }
            const selectedSegments = await getSegments(selectedSegmentIds);
            return { show: isSameRoadCategory(selectedSegments) };
        },
        ({ show }) => {
            const CONTAINER_ID = 'csSwapPedestrianContainer';
            $(`#${CONTAINER_ID}`).remove();
            if (!show) {
                return;
            }

            const $label = $(roadTypeLabelSelector);
            if (!$label.length) {
                return;
            }

            const $button = $('<button>', {
                type: 'button',
                id: 'csBtnSwapPedestrianRoadType',
                title: trans.prefs.showSwapDrivingWalkingButtonTooltip,
                'aria-label': trans.prefs.showSwapDrivingWalkingButtonTooltip
            }).append(`
                <i class="w-icon w-icon-walk" aria-hidden="true"></i>
                <i class="w-icon w-icon-arrow-two-way cs-swap-ped-arrow" aria-hidden="true"></i>
                <i class="w-icon w-icon-car" aria-hidden="true"></i>
            `)
                .on('click', () => runAsync(onSwapPedestrianButtonClick));

            const $container = $('<div>', {
                id: CONTAINER_ID,
                class: 'cs-swap-ped-container'
            }).append($button);

            $label.after($container);
        }
    );

    let isSwappingSegments = false;

    async function onSwapPedestrianButtonClick() {
        if (!swapPedestrianPermitted || isSwappingSegments) {
            return;
        }

        isSwappingSegments = true;
        const $swapButton = $('#csBtnSwapPedestrianRoadType');
        $swapButton.prop('disabled', true);

        const viewport = createSwapViewport();
        let newSegmentIds = [];

        try {
            const selectedSegmentIds = await getSelectedSegments();
            if (!selectedSegmentIds.length) {
                return;
            }

            if (!(await confirmPedestrianSwap())) {
                return;
            }

            const originalSegments = await getSegments(selectedSegmentIds);
            if (originalSegments.length !== selectedSegmentIds.length) {
                return;
            }

            const validationError = await validateSegmentsForSwap(originalSegments);
            if (validationError) {
                WazeWrap.Alerts.error(scriptName, validationError);
                return;
            }

            await viewport.fitSegments(originalSegments);
            const plan = await captureSwapPlan(originalSegments, viewport.loadAt);
            const newRoadType = isPedestrianTypeSegment(originalSegments[0])
                ? wmeRoadType.STREET
                : wmeRoadType.WALKING_TRAIL;

            const replacement = await replaceSegments(plan.snapshots, newRoadType);
            if (replacement.error) {
                WazeWrap.Alerts.error(scriptName, replacement.error);
                return;
            }
            newSegmentIds = Array.from(replacement.idMap.values());

            const warnings = await restoreSegmentsFromSnapshots(plan.snapshots, replacement.idMap);
            const failedJunctionCount = await reconnectJunctions(plan.junctions, replacement.idMap, viewport.loadAt);
            const totalFailedJunctions = plan.unloadedNodeCount + failedJunctionCount;
            if (totalFailedJunctions > 0) {
                warnings.push(trans.swapSegmentTypeWarningReconnectJunctions.replace('{count}', totalFailedJunctions));
            }
            if (warnings.length > 0) {
                WazeWrap.Alerts.warning(scriptName, warnings.join('<br>'));
            }
        } finally {
            isSwappingSegments = false;
            $swapButton.prop('disabled', false);
            if (newSegmentIds.length > 0) {
                // Own error handling, so an error here does not replace the error from the swap.
                await errorHandler(() => sdk.Editing.setSelection({
                    selection: { ids: newSegmentIds, objectType: 'segment' }
                }));
            }
            await errorHandler(viewport.restore);
        }
    }

    async function getSelectedSegments() {
        const selection = await sdk.Editing.getSelection();
        if (selection?.objectType !== 'segment') {
            return [];
        }
        return selection.ids ?? [];
    }

    function getAddresses(segmentIds) {
        return Promise.all(segmentIds.map(segmentId => (
            sdk.DataModel.Segments.getAddress({ segmentId }).catch(ex => {
                if (ex?.name === 'DataModelNotFoundError') {
                    return null;
                }
                throw ex;
            })
        )));
    }

    function getSegments(segmentIds) {
        return Promise.all(segmentIds.map(async segmentId => sdk.DataModel.Segments.getById({ segmentId })))
            .then(segments => segments.filter(Boolean));
    }

    function hasSegmentsPermission(segmentIds, permission) {
        return Promise.all(segmentIds.map(segmentId => sdk.DataModel.Segments.hasPermissions({
            segmentId,
            permission
        }).catch(() => false))).then(perms => perms.every(Boolean));
    }

    function arePrimaryStreetsEqual(addresses) {
        if ((addresses?.length ?? 0) <= 1) {
            return true;
        }
        const firstStreetId = addresses[0]?.street?.id ?? null;
        return addresses.every(addr => (addr?.street?.id ?? null) === firstStreetId);
    }

    function areAltStreetsEqual(addresses) {
        if ((addresses?.length ?? 0) <= 1) {
            return true;
        }
        const getAltIds = addr => {
            return (addr?.altStreets ?? [])
                .map(alt => alt?.street?.id)
                .filter(id => id != null)
                .sort((a, b) => a - b);
        };
        const firstIds = getAltIds(addresses[0]);
        return addresses.slice(1).every(addr => {
            const ids = getAltIds(addr);
            return ids.length === firstIds.length && ids.every((id, i) => id === firstIds[i]);
        });
    }

    async function getOrCreateStreet(streetName, cityId) {
        const street = await sdk.DataModel.Streets.getStreet({ streetName, cityId });
        return street ?? sdk.DataModel.Streets.addStreet({ streetName, cityId });
    }

    function injectCss() {
        const css = [
            buildRoadTypePaletteCss(),
            _settings.addCompactColors ? compactChipCss : '',
            baseCss
        ].join('\n');
        let $style = $('#cs-styles');
        if (!$style.length) {
            $style = $('<style>', { id: 'cs-styles' }).appendTo('head');
        }
        $style.text(css);
    }

    function buildRoadTypePaletteCss() {
        const useOldColors = _settings.useOldRoadColors;
        return Object.entries(roadTypeSettings).map(([roadTypeAbbr, roadType]) => {
            const bgColor = useOldColors ? roadType.svColor : roadType.wmeColor;
            const isDark = (useOldColors ? roadType.svTextColor : roadType.wmeTextColor) === '#ffffff';
            const darkVars = isDark
                ? ' --cs-rt-fg: #ffffff; --cs-rt-checked-border: rgba(0, 0, 0, 0.45); --cs-rt-ring-offset: -3px;'
                : '';
            return `.cs-rt-button-${roadTypeAbbr}, .road-type-chip-select wz-checkable-chip[value="${roadType.id}"] {`
                + ` --cs-rt-bg: ${bgColor};${darkVars} }`;
        }).join('\n');
    }

    function updateSettingsPanelVisibility() {
        $('#csUseOldRoadColorsCheckBox').closest('.cs-control').toggle(Boolean(_settings.roadButtons || _settings.addCompactColors));
        $('.csRoadTypeButtonsCheckBoxContainer').toggle(Boolean(_settings.roadButtons || _settings.hideUncheckedRoadTypeButtons));
        $('.csAddRemoveAddressButtonCheckBoxContainer').toggle(Boolean(_settings.addRemoveAddressButton));
        $('.csAddSwapPrimaryNameCheckBoxContainer').toggle(Boolean(_settings.addSwapPrimaryNameButton));
    }

    async function initUserPanel() {
        const defaultAddressOptions = [
            { value: roadTypeDropdownOption.DEFAULT, text: trans.prefs.setCityToDefault },
            { value: roadTypeDropdownOption.NONE, text: trans.prefs.setStreetCityToNone },
            { value: roadTypeDropdownOption.CONNECTED_CITY, text: trans.prefs.setCityToConnectedSegCity }
        ];
        const $roadTypesDiv = $('<div>', { class: 'csRoadTypeButtonsCheckBoxContainer cs-nested-group' });
        Object.entries(roadTypeSettings).forEach(([roadTypeAbbr, roadType]) => {
            const id = `cs${roadTypeAbbr}CheckBox`;
            const title = roadTypeNamesById.get(roadType.id) ?? roadTypeAbbr;
            const $roadTypeContainer = createSettingsCheckbox(id, 'roadType', title, null, {
                'data-road-type': roadTypeAbbr
            });
            $roadTypesDiv.append($roadTypeContainer);
            if (defaultAddressRoadTypes.includes(roadTypeAbbr)) {
                $roadTypeContainer.append(
                    createSettingsDropdown(
                        `csSet${roadTypeAbbr}CityDropdown`,
                        `setNew${roadTypeAbbr}City`,
                        trans.prefs.setStreetCityToNoneTooltip,
                        defaultAddressOptions
                    )
                );
            }
        });

        const $streetDetailDiv = $('<div>', { class: 'csAddRemoveAddressButtonCheckBoxContainer cs-nested-group' }).append(
            removeAddressButtonConfigs.map(config => createSettingsCheckbox(
                config.checkboxId,
                config.settingName,
                trans.prefs[config.prefLabelKey],
                config.prefTooltipKey ? trans.prefs[config.prefTooltipKey] : undefined
            ))
        );

        const $swapStreetDetailsDiv = $('<div>', { class: 'csAddSwapPrimaryNameCheckBoxContainer cs-nested-group' }).append(
            createSettingsCheckbox(
                'csSwapWholeAddressCheckBox',
                'swapWholeAddress',
                trans.prefs.swapWholeAddress
            )
        );

        const $panel = $('<div>', { id: 'sidepanel-clicksaver' }).append(
            $('<div>', { class: 'cs-section' }).append(
                $('<div>', { class: 'cs-group-label' }).text(trans.prefs.dropdownHelperGroup),
                createSettingsCheckbox(
                    'csRoadTypeButtonsCheckBox',
                    'roadButtons',
                    trans.prefs.roadTypeButtons
                ),
                createSettingsCheckbox(
                    'csAddCompactColorsCheckBox',
                    'addCompactColors',
                    trans.prefs.addCompactColors
                ),
                createSettingsCheckbox(
                    'csHideUncheckedRoadTypeButtonsCheckBox',
                    'hideUncheckedRoadTypeButtons',
                    trans.prefs.hideUncheckedRoadTypeButtons
                ),
                createSettingsCheckbox(
                    'csUseOldRoadColorsCheckBox',
                    'useOldRoadColors',
                    trans.prefs.useOldRoadColors
                ),
                $roadTypesDiv
            ),
            $('<div>', { class: 'cs-section' }).append(
                $('<div>', { class: 'cs-group-label' }).text(trans.prefs.timeSaversGroup),
                createSettingsCheckbox(
                    'csAddAltCityButtonCheckBox',
                    'addAltCityButton',
                    trans.prefs.showAddAltCityButton
                ),
                createSettingsCheckbox(
                    'csAddRemoveAddressButtonCheckBox',
                    'addRemoveAddressButton',
                    trans.prefs.showAddressRemovalButtons
                ),
                $streetDetailDiv,
                swapPedestrianPermitted ? createSettingsCheckbox(
                    'csAddSwapPedestrianButtonCheckBox',
                    'addSwapPedestrianButton',
                    trans.prefs.showSwapDrivingWalkingButton
                ) : '',
                createSettingsCheckbox(
                    'csAddSwapPrimaryNameCheckBox',
                    'addSwapPrimaryNameButton',
                    trans.prefs.showSwapStreetNamesButton
                ),
                $swapStreetDetailsDiv
            )
        );

        $panel.append(
            $('<div>', { class: 'cs-footer' }).append(
                $('<div>').text(`v. ${scriptVersion}${scriptName.toLowerCase().includes('beta') ? ' beta' : ''}`),
                $('<div>').append(
                    $('<a>', { href: forumUrl, target: '_blank', rel: 'noopener' })
                        .text(trans.prefs.discussionForumLinkText)
                        .append($('<i>', { class: 'w-icon w-icon-external-link w-icon-xs', 'aria-hidden': 'true' }))
                )
            )
        );

        const { tabLabel, tabPane } = await sdk.Sidebar.registerScriptTab();
        $(tabLabel).text('CS');
        $(tabPane).append($panel);

        $('.csSettingsControl').on('change', function onSettingsCheckChanged() {
            const { checked } = this;
            const $this = $(this);
            const settingName = $this.data('setting-name');

            if (settingName === 'roadType') {
                $this.siblings('.csDropdownContainer').toggle(checked);
                const roadType = $this.data('road-type');
                _settings.roadTypeButtons = checked
                    ? [...new Set([..._settings.roadTypeButtons, roadType])]
                    : _settings.roadTypeButtons.filter(rt => rt !== roadType);
            } else if (this.tagName === 'SELECT') {
                _settings[settingName] = $this.val();
            } else {
                _settings[settingName] = checked;
            }

            updateSettingsPanelVisibility();

            if (settingName === 'useOldRoadColors' || settingName === 'addCompactColors') {
                injectCss();
            }
            if (this.tagName !== 'SELECT') {
                runAsync(updateControls);
            }
            runAsync(saveSettingsToStorage);
        });
    }

    function createSettingsCheckbox(id, settingName, labelText, titleText, optionalAttributes) {
        const $container = $('<div>', { class: 'cs-control' });
        const $input = $('<input>', {
            type: 'checkbox',
            class: 'csSettingsControl',
            name: id,
            id,
            'data-setting-name': settingName
        }).appendTo($container);
        $('<label>', { for: id }).text(titleText ? `${labelText}*` : labelText).appendTo($container);
        if (titleText) {
            $container.attr({ title: titleText });
        }
        if (optionalAttributes) {
            $input.attr(optionalAttributes);
        }
        return $container;
    }

    function createSettingsDropdown(id, settingName, titleText, options) {
        const $container = $('<div>', { class: 'csDropdownContainer' });
        const $select = $('<select>', {
            class: 'csSettingsControl',
            id,
            'data-setting-name': settingName
        }).appendTo($container);
        if (titleText) {
            $container.attr({ title: titleText });
        }
        options.forEach(option => {
            $select.append($('<option>', {
                value: option.value,
                text: option.text
            }));
        });

        return $container;
    }

    async function updateControls() {
        addCompactRoadTypeChangeEvents();
        addCompactRoadTypeColors();
        await Promise.all([
            updateAddressButtons(),
            addRoadTypeButtons(),
            addSwapPedestrianButton(),
            addSwapPrimaryNameButton(),
            hideUncheckedRoadTypeButtons()
        ]);
    }

    function replaceWord(target, searchWord, replaceWithWord) {
        return target.replace(new RegExp(String.raw`\b${searchWord}\b`, 'g'), replaceWithWord);
    }

    function titleCase(word) {
        return word.charAt(0).toUpperCase() + word.substring(1).toLowerCase();
    }
    function mcCase(word) {
        return word.charAt(0).toUpperCase() + word.charAt(1).toLowerCase()
            + word.charAt(2).toUpperCase() + word.substring(3).toLowerCase();
    }
    function upperCase(word) {
        return word.toUpperCase();
    }

    function processSubstring(target, substringRegex, processFunction) {
        const substrings = target.match(substringRegex);
        if (substrings) {
            for (const substring of substrings) {
                const newSubstring = processFunction(substring);
                target = replaceWord(target, substring, newSubstring);
            }
        }
        return target;
    }

    function onPaste(e) {
        const targetNode = e.target;
        if (targetNode.name === 'streetName' || targetNode.className.includes('street-name')) {
            // Get the text that's being pasted.
            let pastedText = e.clipboardData.getData('text/plain');

            // If pasting text in ALL CAPS...
            if (/^[^a-z]*$/.test(pastedText)) {
                [
                    // Title case all words first.
                    [/\b[a-zA-Z]+(?:'S)?\b/g, titleCase],

                    // Then process special cases.
                    [/\bMC\w+\b/ig, mcCase], // e.g. McCaulley
                    [/\b(?:I|US|SH|SR|CH|CR|CS|PR|PS)\s*-?\s*\d+\w*\b/ig, upperCase], // e.g. US-25, US25
                    /* eslint-disable-next-line max-len */
                    [/\b(?:AL|AK|AS|AZ|AR|CA|CO|CT|DE|DC|FM|FL|GA|GU|HI|ID|IL|IN|IA|KS|KY|LA|ME|MH|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|MP|OH|OK|OR|PW|PA|PR|RI|SC|SD|TN|TX|UT|VT|VI|VA|WA|WV|WI|WY)\s*-?\s*\d+\w*\b/ig, upperCase], // e.g. WV-52
                    [/\b(?:NE|NW|SE|SW)\b/ig, upperCase]
                ].forEach(item => {
                    pastedText = processSubstring(pastedText, item[0], item[1]);
                });

                // Insert new text in the focused node.
                document.execCommand('insertText', false, pastedText);

                // Prevent the default paste behavior.
                e.preventDefault();
                return false;
            }
        }
        return true;
    }

    function getTranslationObject(localeCode) {
        if (!translations) {
            return defaultTranslation;
        }
        let locale = (localeCode || defaultLocale).toLowerCase();
        if (!Object.hasOwn(translations, locale)) {
            locale = defaultLocale;
        }
        const loaded = translations[locale] ?? {};
        return {
            ...defaultTranslation,
            ...loaded,
            roadTypeButtons: { ...defaultTranslation.roadTypeButtons, ...loaded.roadTypeButtons },
            prefs: { ...defaultTranslation.prefs, ...loaded.prefs }
        };
    }

    function showInfoAlert(message) {
        WazeWrap.Alerts.info(scriptName, message, false, false, 2000);
    }

    async function errorHandler(callback) {
        try {
            await callback();
            return true;
        } catch (ex) {
            logError(ex);
            return false;
        }
    }

    function runAsync(callback) {
        errorHandler(callback).catch(logError);
    }

    /**
     * This event handler is needed in the following scenarios:
     * 1. When the user changes the selected compact road type chip to adjust its styling/visibility.
     * 2. When the swap alternative name button is clicked.
     */
    function onSegmentsChanged() {
        addCompactRoadTypeColors();
        return Promise.all([
            updateAddressButtons(),
            addSwapPrimaryNameButton(),
            hideUncheckedRoadTypeButtons()
        ]);
    }

    async function onCopyCoordinatesShortcut() {
        try {
            const center = await sdk.Map.getMapCenter();
            const output = `${center.lat.toFixed(5)}, ${center.lon.toFixed(5)}`;
            await navigator.clipboard.writeText(output);
            showInfoAlert(trans.copyCoordinatesToast.replace('{coords}', output));
        } catch (err) {
            logError('Failed to copy map center coordinates to clipboard:', err);
        }
    }

    async function toggleUserSettingShortcut(settingKey, enabledToast, disabledToast) {
        const options = await sdk.Settings.getUserSettings();
        options[settingKey] = !options[settingKey];
        await sdk.Settings.setUserSettings(options);
        showInfoAlert(options[settingKey] ? enabledToast : disabledToast);
    }

    async function createShortcut(shortcutId, description, handler) {
        let shortcutKeys = _settings.shortcuts?.[shortcutId] ?? null;
        if (shortcutKeys && await sdk.Shortcuts.areShortcutKeysInUse({ shortcutKeys })) {
            shortcutKeys = null;
        }
        const callback = () => runAsync(handler);
        await sdk.Shortcuts.createShortcut({
            shortcutId,
            shortcutKeys,
            description,
            callback
        });
    }

    async function registerShortcuts() {
        const shortcuts = [
            [
                'toggleTwoWaySegDrawingShortcut',
                'Toggle new segment two-way drawing',
                () => toggleUserSettingShortcut('isCreateRoadsAsTwoWay', trans.drawNewSegmentsTwoWayToast, trans.drawNewSegmentsOneWayToast)
            ],
            [
                'toggleAllTurnsAllowedShortcut',
                'Toggle new segment all turns allowed',
                () => toggleUserSettingShortcut('isCreateRoadsWithAllTurnsAllowed', trans.drawNewSegmentsAllTurnsAllowedToast, trans.drawNewSegmentsNoTurnsAllowedToast)
            ],
            [
                'toggleCompactModeShortcut',
                'Toggle compact mode',
                () => toggleUserSettingShortcut('isCompactMode', trans.compactModeEnabledToast, trans.compactModeDisabledToast)
            ],
            ['copyCoordinatesShortcut', 'Copy map center coordinates', onCopyCoordinatesShortcut],
            ...removeAddressButtonConfigs.map(({ shortcutId, tooltipKey, removeStreet, removeCity }) => [
                shortcutId,
                defaultTranslation[tooltipKey],
                () => onRemoveAddressButton({ removeStreet, removeCity })
            ]),
            ['addAltCityShortcut', defaultTranslation.addAltCityButtonText, onAddAltCityButtonClick]
        ];
        if (swapPedestrianPermitted) {
            shortcuts.push(['swapPedestrianShortcut', 'Swap driving/walking segment type', onSwapPedestrianButtonClick]);
        }
        await Promise.all(shortcuts.map(([id, description, callback]) => errorHandler(() => createShortcut(id, description, callback))));
    }

    const hideUncheckedRoadTypeButtons = latestAsync(
        async () => {
            if (!document.querySelector(roadTypeChipSelector)) {
                return null;
            }
            if (!_settings.hideUncheckedRoadTypeButtons) {
                return { hide: false, checkedRoadTypes: null };
            }

            const selection = await getSelectedSegments();
            if (!selection?.length) {
                return null;
            }
            const selectedRoadTypes = (await getSegments(selection))
                .map(segment => segment.roadType);

            const checkedRoadTypes = new Set([
                ..._settings.roadTypeButtons.map(rtb => roadTypeSettings[rtb]?.id).filter(id => id != null),
                ...selectedRoadTypes
            ]);
            return { hide: true, checkedRoadTypes };
        },
        ({ hide, checkedRoadTypes }) => {
            document.querySelectorAll(roadTypeChipItemSelector).forEach(chip => {
                const chipItem = chip.closest('wz-tooltip') ?? chip;
                const shouldHide = hide && chip.value !== 'MIXED' && !checkedRoadTypes.has(Number(chip.value));
                chipItem.classList.toggle('cs-hidden-chip', shouldHide);
            });
        }
    );

    function matchesOrContains(node, selector) {
        return node.matches(selector) || Boolean(node.querySelector(selector));
    }

    function scanEditPanelMutations(mutations) {
        const flags = {
            hasDropdown: false,
            hasChips: false,
            hasAddressEdit: false,
            hasAltStreets: false
        };
        const checks = [
            ['hasDropdown', roadTypeDropdownSelector],
            ['hasChips', roadTypeChipSelector],
            ['hasAddressEdit', 'div.address-edit'],
            ['hasAltStreets', '.alt-streets, span.alt-street-preview']
        ];
        const addedElements = mutations.flatMap(m => Array.from(m.addedNodes))
            .filter(node => node.nodeType === Node.ELEMENT_NODE);

        for (const addedNode of addedElements) {
            for (const [key, selector] of checks) {
                if (!flags[key] && matchesOrContains(addedNode, selector)) {
                    flags[key] = true;
                }
            }
        }
        return flags;
    }

    async function handleEditPanelMutations(mutations) {
        const { hasDropdown, hasChips, hasAddressEdit, hasAltStreets } = scanEditPanelMutations(mutations);

        const tasks = [];
        if (hasDropdown) {
            tasks.push(addRoadTypeButtons());
        }
        if (hasChips) {
            $('#csRoadTypeButtonsContainer').remove();
            addCompactRoadTypeChangeEvents();
            addCompactRoadTypeColors();
            tasks.push(hideUncheckedRoadTypeButtons());
        }
        if (hasDropdown || hasChips) {
            tasks.push(addSwapPedestrianButton());
        }
        if (hasAddressEdit) {
            tasks.push(updateAddressButtons());
        }
        if (hasAltStreets) {
            tasks.push(addSwapPrimaryNameButton());
        }
        if (tasks.length > 0) {
            await Promise.all(tasks);
        }
    }

    async function init() {
        [sdk, translations] = await Promise.all([
            Promise.resolve(bootstrap({ mode: 'async', scriptUpdateMonitor: { downloadUrl } })),
            loadTranslations()
        ]);

        WazeWrap.Interface.ShowScriptUpdate(scriptName, scriptVersion, updateMessage, forumUrl);
        logDebug('Initializing...');

        const [{ localeCode }, roadTypes, swapPermitted] = await Promise.all([
            Promise.resolve(sdk.Settings.getLocale()),
            Promise.resolve(sdk.DataModel.Segments.getRoadTypes()),
            isSwapPedestrianPermitted()
        ]);
        trans = getTranslationObject(localeCode);
        roadTypeNamesById = new Map(roadTypes.map(rt => [rt.id, rt.localizedName]));
        swapPedestrianPermitted = swapPermitted;

        document.addEventListener('paste', onPaste);

        sdk.Events.trackDataModelEvents({ dataModelName: 'segments' });
        sdk.Events.on({
            eventName: 'wme-data-model-objects-changed',
            eventHandler: evt => {
                if (evt?.dataModelName && evt.dataModelName !== 'segments') {
                    return;
                }
                runAsync(async () => {
                    if (evt?.objectIds?.length) {
                        const selectedIds = new Set(await getSelectedSegments());
                        if (!evt.objectIds.some(id => selectedIds.has(id))) {
                            return;
                        }
                    }
                    await onSegmentsChanged();
                });
            }
        });
        sdk.Events.on({
            eventName: 'wme-selection-changed',
            eventHandler: () => runAsync(updateControls)
        });

        // check for changes in the edit-panel
        const observer = new MutationObserver(mutations => runAsync(() => handleEditPanelMutations(mutations)));

        const editPanel = document.getElementById('edit-panel');
        // Cancel button doesn't change the datamodel so re-add the swap arrow on cancel click
        $(editPanel).on('click', '.alt-address-cancel-button', () => {
            if (_settings.addSwapPrimaryNameButton) {
                runAsync(addSwapPrimaryNameButton);
            }
        });
        observer.observe(editPanel, { childList: true, subtree: true });
        await initUserPanel();
        loadSettingsFromStorage();
        injectCss();
        await registerShortcuts();
        window.addEventListener('beforeunload', writeSettingsToStorage, false);
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') runAsync(saveSettingsToStorage);
        });
        await errorHandler(updateControls); // In case of PL w/ segments selected.

        logDebug('Initialized');
    }

    const compactChipCss = `
        /* Compact mode road type chips */
        #segment-edit-general wz-chip-select.road-type-chip-select {
            margin-top: 4px;
            gap: 5px 2px;
        }
        .road-type-chip-select wz-checkable-chip:not([disabled]) {
            --space-always-xs: 5px;
            border-radius: 9999px;
        }
        .road-type-chip-select wz-checkable-chip[value]:not([value="MIXED"]):not([disabled]) {
            --wz-chip-background-color: var(--cs-rt-bg);
            --wz-chip-color: var(--cs-rt-fg, #000000);
            --wz-chip-border-color: rgba(0, 0, 0, 0.25);
            --wz-chip-hover-background-color: color-mix(in srgb, var(--cs-rt-bg) 90%, #000);
            --wz-chip-hover-border-color: rgba(0, 0, 0, 0.4);
            --wz-chip-active-background-color: var(--cs-rt-bg);
            --wz-chip-active-border-color: var(--cs-rt-fg, #000000);
            --wz-chip-focus-border-color: var(--cs-rt-fg, #000000);
            --wz-chip-checked-background-color: var(--cs-rt-bg);
            --wz-chip-checked-color: var(--cs-rt-fg, #000000);
            --wz-chip-checked-border-color: var(--cs-rt-checked-border, #000000);
        }
        .road-type-chip-select wz-checkable-chip[value]:not([value="MIXED"])[checked]:not([checked="false"]):not([disabled]) {
            outline: 2px solid var(--cs-rt-fg, #000000);
            outline-offset: var(--cs-rt-ring-offset, -2px);
        }
        .road-type-chip-select wz-checkable-chip:focus-visible {
            box-shadow: 0 0 0 2px var(--background_default, #ffffff), 0 0 0 4px var(--primary_variant, #0075e3);
        }
        .road-type-chip-select wz-checkable-chip:not([checked]):focus-visible,
        .road-type-chip-select wz-checkable-chip[checked="false"]:focus-visible {
            outline: none;
        }
        .road-type-chip-select .cs-chip-wrapper {
            position: relative;
            display: inline-flex;
        }
        .road-type-chip-select .cs-chip-check-badge {
            position: absolute;
            top: -4px;
            inset-inline-end: -3px;
            width: 13px;
            height: 13px;
            border-radius: 50%;
            background: var(--content_default, #202124);
            color: var(--background_default, #ffffff);
            border: 1.5px solid var(--background_default, #ffffff);
            display: none;
            align-items: center;
            justify-content: center;
            font-size: 10px;
            line-height: 1;
            pointer-events: none;
            z-index: 2;
        }
        .road-type-chip-select .cs-chip-check-badge .w-icon {
            transform: scale(0.75);
        }
        .road-type-chip-select .cs-chip-wrapper:has(> wz-checkable-chip[checked]:not([checked="false"])) > .cs-chip-check-badge {
            display: inline-flex;
        }
    `;

    const baseCss = `
        /* Shared custom button primitives */
        .cs-rt-button,
        #csBtnSwapPedestrianRoadType,
        .cs-swap-primary-name-btn {
            appearance: none;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            line-height: 1;
            border-radius: 4px;
            cursor: pointer;
        }

        /* Road type buttons (Regular mode) */
        .cs-rt-buttons-container {
            display: flex;
            flex-wrap: wrap;
            gap: 5px 6px;
            margin-bottom: 6px;
        }
        .cs-rt-buttons-group {
            display: inline-flex;
            flex-wrap: wrap;
            gap: 3px;
        }
        .cs-rt-buttons-group:empty {
            display: none;
        }
        .cs-rt-button {
            height: 21px;
            padding: 0 5px;
            font-size: 11px;
            font-weight: 600;
            background-color: var(--cs-rt-bg);
            color: var(--cs-rt-fg, #000000);
            border: 1px solid color-mix(in srgb, var(--cs-rt-bg) 85%, #000);
            box-shadow: 0 2px color-mix(in srgb, var(--cs-rt-bg) 50%, #000);
            user-select: none;
            transition: background-color 0.12s ease, transform 0.08s ease;
        }
        .cs-rt-button:hover {
            background-color: color-mix(in srgb, var(--cs-rt-bg) 90%, #000);
        }
        .cs-rt-button:active {
            box-shadow: none;
            transform: translateY(2px);
        }

        /* Swap Driving <-> Walking button */
        #segment-edit-general div.road-type-control {
            position: relative;
        }
        .cs-swap-ped-container {
            position: absolute;
            top: -2px;
            inset-inline-end: 0;
        }
        #csBtnSwapPedestrianRoadType {
            gap: 3px;
            height: 20px;
            padding: 0 4px;
            font-size: 17px;
            border: none;
            background: transparent;
            color: var(--content_default, #202124);
            transition: background-color 0.15s ease;
        }
        #csBtnSwapPedestrianRoadType:hover {
            background-color: var(--surface_variant, rgba(0, 0, 0, 0.06));
        }
        #csBtnSwapPedestrianRoadType:disabled {
            opacity: 0.45;
            cursor: progress;
        }
        .cs-swap-ped-arrow {
            color: var(--alarming_variant, #e42828);
        }

        /* Swap Primary/Alt Street Name button */
        .cs-swap-primary-name-btn {
            min-width: 24px;
            min-height: 24px;
        }
        #edit-panel .alt-street-preview.disabled .cs-swap-primary-name-btn {
            cursor: pointer;
            opacity: 1;
        }

        /* Shared Address action buttons container */
        #csAddressButtonContainer {
            display: flow-root;
        }
        #csAddressButtonContainer.cs-address-btn-container--compact {
            padding-bottom: 4px;
        }
        #csAddressButtonContainer > wz-label {
            float: inline-start;
            margin: 0;
            margin-block-end: 2px;
            width: auto;
            line-height: 24px;
        }
        #csAddressButtonContainer > .cs-add-alt-city-btn {
            float: inline-end;
            margin: 0;
            margin-block-end: 2px;
            margin-inline-start: 0.4em;
        }
        #csAddressButtonContainer > .cs-address-remove-group {
            float: inline-end;
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: flex-end;
            gap: 2px 0.4em;
            margin-block-end: 2px;
            max-width: 100%;
        }
        #csAddressButtonContainer .cs-add-alt-city-btn--hidden {
            visibility: hidden;
            pointer-events: none;
        }
        #csAddressButtonContainer .cs-address-btn-wrap {
            display: inline-flex;
        }
        #csAddressButtonContainer .cs-address-btn-icon {
            font-size: 12px;
            margin-inline-end: 2px;
        }

        /* Non-destructive compact road type chip hiding */
        .cs-hidden-chip {
            display: none !important;
        }

        #sidepanel-clicksaver .cs-control input[type="checkbox"]:focus:not(:focus-visible) {
            outline: none;
        }
        .cs-rt-button:focus-visible,
        #csBtnSwapPedestrianRoadType:focus-visible,
        .cs-swap-primary-name-btn:focus-visible,
        #sidepanel-clicksaver .cs-control input[type="checkbox"]:focus-visible,
        #sidepanel-clicksaver select.csSettingsControl:focus-visible {
            outline: 2px solid var(--primary_variant, #0075e3);
            outline-offset: 2px;
        }

        /* Sidepanel settings tab */
        #sidepanel-clicksaver {
            font-size: 13px;
            color: var(--content_default, #202124);
        }
        #sidepanel-clicksaver .cs-section {
            margin-bottom: 12px;
        }
        #sidepanel-clicksaver .cs-section:last-of-type {
            margin-bottom: 0;
        }
        #sidepanel-clicksaver .cs-group-label {
            font-size: 11px;
            text-transform: uppercase;
            font-weight: 700;
            letter-spacing: 0.04em;
            color: var(--content_p1, #3c4043);
            margin-bottom: 5px;
        }
        #sidepanel-clicksaver .cs-control {
            display: flex;
            flex-wrap: wrap;
            align-items: flex-start;
            gap: 2px 7px;
            margin-bottom: 3px;
        }
        #sidepanel-clicksaver .cs-control input[type="checkbox"] {
            appearance: none;
            width: 14px;
            height: 14px;
            margin: 2px 0 0;
            flex: 0 0 auto;
            border: 2px solid var(--hairline_strong, #90959c);
            border-radius: 3px;
            display: inline-grid;
            place-content: center;
            cursor: pointer;
            transition: background-color 0.12s ease, border-color 0.12s ease;
        }
        #sidepanel-clicksaver .cs-control input[type="checkbox"]:hover,
        #sidepanel-clicksaver .cs-control:has(> label:hover) > input[type="checkbox"] {
            border-color: var(--primary_variant, #0075e3);
        }
        #sidepanel-clicksaver .cs-control input[type="checkbox"]:checked {
            background-color: var(--primary_variant, #0075e3);
            border-color: var(--primary_variant, #0075e3);
        }
        #sidepanel-clicksaver .cs-control input[type="checkbox"]:checked::after {
            content: "";
            width: 4px;
            height: 8px;
            border: solid var(--on_primary, #ffffff);
            border-width: 0 2px 2px 0;
            transform: translateY(-1px) rotate(42deg);
        }
        #sidepanel-clicksaver .cs-control label {
            flex: 1 1 0;
            min-width: 0;
            margin: 0;
            font-weight: normal;
            line-height: 1.3;
            cursor: pointer;
        }
        #sidepanel-clicksaver .cs-nested-group {
            margin-inline-start: 21px;
        }
        #sidepanel-clicksaver .csDropdownContainer {
            flex: 0 0 100%;
            padding-inline-start: 21px;
            margin: 2px 0 4px;
        }
        #sidepanel-clicksaver select.csSettingsControl {
            font-size: 12px;
            height: 25px;
            padding: 2px 6px;
            background-color: var(--background_variant, #f2f4f7);
            color: var(--content_default, #202124);
            border: 1px solid var(--hairline, #d5d7db);
            border-radius: 6px;
            width: 100%;
            text-overflow: ellipsis;
            cursor: pointer;
        }
        #sidepanel-clicksaver select.csSettingsControl:hover {
            border-color: var(--hairline_strong, #90959c);
        }
        #sidepanel-clicksaver select.csSettingsControl option {
            background-color: var(--background_default, #ffffff);
            color: var(--content_default, #202124);
        }
        #sidepanel-clicksaver .cs-footer {
            margin-top: 12px;
            padding-top: 6px;
            border-top: 1px solid var(--hairline, #d5d7db);
            font-size: 11px;
            color: var(--content_p3, #72767d);
            display: flex;
            flex-direction: column;
            gap: 2px;
        }
        #sidepanel-clicksaver .cs-footer a {
            color: var(--primary_variant, #0075e3);
            text-decoration: none;
            display: inline-flex;
            align-items: center;
            gap: 4px;
            width: fit-content;
        }
        #sidepanel-clicksaver .cs-footer a:hover {
            text-decoration: underline;
        }
    `;

    function skipLoginDialog(tries = 0) {
        if (sdk || tries === 1000) return;
        const loginBtn = document.querySelector('wz-button.do-login');
        if (loginBtn) {
            loginBtn.click();
            return;
        }
        setTimeout(skipLoginDialog, 100, tries + 1);
    }

    function setValue(object, path, value) {
        const pathParts = path.split('.');
        const lastPart = pathParts.pop();
        let target = object;
        for (const part of pathParts) {
            target = (target[part] ??= {});
        }
        target[lastPart] = value;
    }

    function convertTranslationsArrayToObject(arrayIn) {
        if (!Array.isArray(arrayIn) || arrayIn.length === 0) {
            return {};
        }
        const [header, ...rows] = arrayIn;
        const languages = header.slice(1).map(lang => lang.toLowerCase());
        const result = Object.fromEntries(languages.map(lang => [lang, {}]));

        for (const [propertyPath, ...values] of rows) {
            if (!propertyPath) {
                continue;
            }
            values.forEach((value, idx) => {
                if (value && languages[idx]) {
                    setValue(result[languages[idx]], propertyPath, value);
                }
            });
        }
        return result;
    }

    async function loadTranslations() {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        try {
            const res = await fetch(`${translationsUrl}?${DEC(apiKey)}`, { signal: controller.signal });
            if (!res.ok) {
                logError(`Error loading translations spreadsheet (HTTP ${res.status}). Using default translation (English).`);
                return null;
            }
            const data = await res.json();
            logDebug('Translations loaded.');
            return convertTranslationsArrayToObject(data.values);
        } catch (ex) {
            logError('Error loading translations spreadsheet. Using default translation (English).', ex);
            return null;
        } finally {
            clearTimeout(timer);
        }
    }

    skipLoginDialog();
    init().catch(ex => logError('Initialization failed.', ex));
})();

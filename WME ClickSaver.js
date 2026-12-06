// ==UserScript==
// @name            WME ClickSaver
// @namespace       https://greasyfork.org/users/45389
// @version         2026.12.06.001
// @description     Various UI changes to make editing faster and easier.
// @author          MapOMatic
// @include         /^https:\/\/(www|beta)\.waze\.com\/(?!user\/)(.{2,6}\/)?editor\/?.*$/
// @license         GNU GPLv3
// @connect         sheets.googleapis.com
// @connect         greasyfork.org
// @contributionURL https://github.com/WazeDev/Thank-The-Authors
// @grant           GM_xmlhttpRequest
// @grant           GM_addElement
// @require         https://greasyfork.org/scripts/24851-wazewrap/code/WazeWrap.js
// @require         https://update.greasyfork.org/scripts/509664/WME%20Utils%20-%20Bootstrap.js
// ==/UserScript==

/* global $ */
/* global I18n */
/* global WazeWrap */
/* global bootstrap */

/* eslint-disable max-classes-per-file */

(function main() {
    'use strict';

    const updateMessage = 'Address removal buttons can now be enabled independently. Choose any combination of Street, City and Address (street & city) removal buttons.<br><br>' +
        '<i>Note: If you previously had both Street and City checked for a single button, enable "Address (street & city)" to get the combined button back.</i>';
    const scriptName = GM_info.script.name;
    const scriptVersion = GM_info.script.version;
    const downloadUrl = 'https://greasyfork.org/scripts/369629-wme-clicksaver/code/WME%20ClickSaver.user.js';
    const forumUrl = 'https://www.waze.com/forum/viewtopic.php?f=819&t=199894';
    const translationsUrl = 'https://sheets.googleapis.com/v4/spreadsheets/1ZlE9yhNncP9iZrPzFFa-FCtYuK58wNOEcmKqng4sH1M/values/ClickSaver';
    const apiKey = 'YTJWNVBVRkplbUZUZVVGMFl6aFVjMjVOTW0wNU5GaG5kVE40TUZoNWJVZEhWbU5rUjNacVdtdFlWUT09';
    const DEC = s => atob(atob(s));
    let sdk;

    // This function is injected into the page.
    async function clicksaver(argsObject) {
        /* eslint-disable object-curly-newline */
        const roadTypeDropdownSelector = 'div.road-type-select, div[class*="roadTypeSelect--"]';
        const roadTypeChipSelector = 'wz-chip-select.road-type-chip-select';
        const roadTypeChipItemSelector = `${roadTypeChipSelector} wz-checkable-chip`;
        const addressEditSelector = '#segment-edit-general div.address-edit';
        const roadTypeLabelSelector = '#segment-edit-general > form > div > div.road-type-control > wz-label';
        // const PARKING_SPACES_DROPDOWN_SELECTOR = 'select[name="estimatedNumberOfSpots"]';
        // const PARKING_COST_DROPDOWN_SELECTOR = 'select[name="costType"]';
        const settingsStoreName = 'clicksaver_settings';
        const defaultTranslation = {
            roadTypeButtons: {
                St: { text: 'St' },
                PS: { text: 'PS' },
                mH: { text: 'mH' },
                MH: { text: 'MH' },
                Fw: { text: 'Fw' },
                Rmp: { text: 'Rmp' },
                OR: { text: 'OR' },
                PLR: { text: 'PLR' },
                PR: { text: 'PR' },
                Fer: { text: 'Fer' },
                WT: { text: 'WT' },
                PB: { text: 'PB' },
                Sw: { text: 'Sw' },
                RR: { text: 'RR' },
                RT: { text: 'RT' },
                Pw: { text: 'Pw' }
            },
            prefs: {
                dropdownHelperGroup: 'DROPDOWN HELPERS',
                roadTypeButtons: 'Add road type buttons',
                useOldRoadColors: 'Use old road colors (requires refresh)',
                setCityToDefault: 'Keep default value',
                setStreetCityToNone: 'Set Street/City to None (new seg\'s only)',
                // eslint-disable-next-line camelcase
                setStreetCityToNone_Title: 'NOTE: Only works if connected directly or indirectly'
                    + ' to a segment with State / Country already set.',
                setCityToConnectedSegCity: 'Set City to connected segment\'s City',
                parkingCostButtons: 'Add PLA cost buttons',
                parkingSpacesButtons: 'Add PLA estimated spaces buttons',
                timeSaversGroup: 'TIME SAVERS',
                discussionForumLinkText: 'Discussion Forum',
                showAddAltCityButton: 'Show "Add alt city" button',
                showSwapDrivingWalkingButton: 'Show "Swap driving<->walking segment type" button',
                // eslint-disable-next-line camelcase
                showSwapDrivingWalkingButton_Title: 'Swap between driving-type and walking-type segments. WARNING! This will DELETE and recreate the segment.',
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
            // eslint-disable-next-line camelcase
            swapSegmentTypeError_Paths: 'Paths must be removed from segment before changing between driving and pedestrian road type.',
            addAltCityButtonText: 'Add alt city',
            removeStreetButtonText: 'Street',
            removeCityButtonText: 'City',
            removeAddressButtonText: 'Address',
            removeStreetButtonTooltip: 'Remove street name',
            removeCityButtonTooltip: 'Remove city name',
            removeAddressButtonTooltip: 'Remove street and city name',
            segmentHasStreetNameAndHouseNumbers: 'Cannot remove street name from a segment with house numbers'
        };

        const roadTypeDropdownOption = {
            DEFAULT: 'DEFAULT',
            NONE: 'NONE',
            CONNECTED_CITY: 'CONNECTED_CITY'
        };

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
        const removeAddressButtonConfigs = [
            {
                checkboxId: 'csRemoveStreetNameCheckBox',
                settingName: 'removeStreetName',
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

        // function log(message) {
        //     console.log('ClickSaver:', message);
        // }

        function logDebug(message) {
            console.debug('ClickSaver:', message);
        }

        // function logWarning(message) {
        //     console.warn('ClickSaver:', message);
        // }

        function logError(message, ...args) {
            console.error(`${argsObject.scriptName}:`, message, ...args);
        }

        function isChecked(checkboxId) {
            return $(`#${checkboxId}`).is(':checked');
        }

        async function isSwapPedestrianPermitted() {
            const userInfo = await sdk.State.getUserInfo();
            const rank = userInfo.rank + 1;
            return rank >= 4 || (rank === 3 && userInfo.isAreaManager);
        }

        function setChecked(checkboxId, checked) {
            $(`#${checkboxId}`).prop('checked', checked);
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
                lastVersion: null,
                roadButtons: true,
                roadTypeButtons: ['St', 'PS', 'mH', 'MH', 'Fw', 'Rmp', 'PLR', 'PR', 'PB'],
                parkingCostButtons: true,
                parkingSpacesButtons: true,
                setNewPLRCity: roadTypeDropdownOption.DEFAULT,
                setNewPRCity: roadTypeDropdownOption.DEFAULT,
                setNewRRCity: roadTypeDropdownOption.DEFAULT,
                setNewPBCity: roadTypeDropdownOption.DEFAULT,
                setNewORCity: roadTypeDropdownOption.DEFAULT,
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

            setChecked('csRoadTypeButtonsCheckBox', _settings.roadButtons);
            if (_settings.roadTypeButtons) {
                Object.keys(roadTypeSettings).forEach(roadTypeAbbr => {
                    const checked = _settings.roadTypeButtons.indexOf(roadTypeAbbr) !== -1;
                    const selector = `cs${roadTypeAbbr}CheckBox`;
                    setChecked(selector, checked);
                    if (!checked) {
                        $(`#${selector}`).siblings('.csDropdownContainer').hide();
                    }
                });
            }

            $('.csRoadTypeButtonsCheckBoxContainer').toggle(_settings.roadButtons);
            $('.csAddRemoveAddressButtonCheckBoxContainer').toggle(_settings.addRemoveAddressButton);
            $('.csAddSwapPrimaryNameCheckBoxContainer').toggle(_settings.addSwapPrimaryNameButton);

            // setChecked('csParkingSpacesButtonsCheckBox', _settings.parkingSpacesButtons);
            // setChecked('csParkingCostButtonsCheckBox', _settings.parkingCostButtons);
            setDropdownValue('csSetPLRCityDropdown', _settings.setNewPLRCity);
            setDropdownValue('csSetPRCityDropdown', _settings.setNewPRCity);
            setDropdownValue('csSetRRCityDropdown', _settings.setNewRRCity);
            setDropdownValue('csSetPBCityDropdown', _settings.setNewPBCity);
            setDropdownValue('csSetORCityDropdown', _settings.setNewORCity);
            setChecked('csUseOldRoadColorsCheckBox', _settings.useOldRoadColors);
            setChecked('csAddAltCityButtonCheckBox', _settings.addAltCityButton);
            setChecked('csAddSwapPedestrianButtonCheckBox', _settings.addSwapPedestrianButton);
            setChecked('csAddCompactColorsCheckBox', _settings.addCompactColors);
            setChecked('csAddSwapPrimaryNameCheckBox', _settings.addSwapPrimaryNameButton);
            setChecked('csSwapWholeAddressCheckBox', _settings.swapWholeAddress);
            setChecked('csHideUncheckedRoadTypeButtonsCheckBox', _settings.hideUncheckedRoadTypeButtons);
            setChecked('csAddRemoveAddressButtonCheckBox', _settings.addRemoveAddressButton);
            removeAddressButtonConfigs.forEach(config => setChecked(config.checkboxId, _settings[config.settingName]));
        }

        function setDropdownValue(dropdownId, value) {
            $(`#${dropdownId}`).val(value);
        }

        async function saveSettingsToStorage() {
            const shortcuts = await sdk.Shortcuts.getAllShortcuts();
            _settings.shortcuts = Object.fromEntries(shortcuts.map(shortcut => [shortcut.shortcutId, shortcut.shortcutKeys]));
            writeSettingsToStorage();
        }

        function writeSettingsToStorage() {
            const settings = {
                ..._settings,
                lastVersion: argsObject.scriptVersion,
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
                sdk.DataModel.Segments.getConnectedSegments({ segmentId, reverseDirection: false }),
                sdk.DataModel.Segments.getConnectedSegments({ segmentId, reverseDirection: true })
            ]);
            return [...forward, ...reverse].map(segment => segment.id);
        }

        async function getFirstConnectedSegmentAddress(segmentId) {
            const visited = new Set([segmentId]);
            const segmentIDsToSearch = [segmentId];
            while (segmentIDsToSearch.length > 0) {
                const startSegmentID = segmentIDsToSearch.pop();
                const connectedSegmentIDs = await getConnectedSegmentIDs(startSegmentID);
                const connectedAddresses = await getAddresses(connectedSegmentIDs);
                const firstAddress = connectedAddresses.find(address => address && !address.isEmpty);
                if (firstAddress) return firstAddress;

                connectedSegmentIDs.forEach(segmentID => {
                    if (!visited.has(segmentID)) {
                        visited.add(segmentID);
                        segmentIDsToSearch.push(segmentID);
                    }
                });
            }
            return null;
        }

        async function setStreetAndCity(setCity, segmentIds) {
            for (const segmentId of segmentIds) {
                const address = await sdk.DataModel.Segments.getAddress({ segmentId });
                if (address.isEmpty) {
                    const addr = await getFirstConnectedSegmentAddress(segmentId);
                    if (addr) {
                        const addressData = {
                            cityName: setCity && !addr.city?.isEmpty ? addr.city.name : '',
                            streetName: '',
                            countryId: addr.country?.id,
                            stateId: addr.state?.id
                        };

                        await sdk.DataModel.Segments.updateAddress({
                            segmentId,
                            addressData
                        });
                    }
                }
            }
        }

        class WaitForElementError extends Error { }

        function waitForElem(selector) {
            return new Promise((resolve, reject) => {
                function checkIt(tries = 0) {
                    if (tries < 150) { // try for about 3 seconds;
                        const elem = document.querySelector(selector);
                        setTimeout(() => {
                            if (!elem) {
                                checkIt(++tries);
                            } else {
                                resolve(elem);
                            }
                        }, 20);
                    } else {
                        reject(new WaitForElementError(`Element was not found within 3 seconds: ${selector}`));
                    }
                }
                checkIt();
            });
        }

        async function waitForShadowElem(parentElemSelector, shadowElemSelector) {
            const parentElem = await waitForElem(parentElemSelector);
            return new Promise((resolve, reject) => {
                function checkIt(tries = 0) {
                    if (tries < 150) { // try for about 3 seconds;
                        const shadowElem = parentElem.shadowRoot?.querySelector(shadowElemSelector);
                        setTimeout(() => {
                            if (!shadowElem) {
                                checkIt(++tries);
                            } else {
                                resolve({ shadowElem, parentElem });
                            }
                        }, 20);
                    } else {
                        reject(new WaitForElementError(`Shadow element was not found within 3 seconds: ${shadowElemSelector}`));
                    }
                }
                checkIt();
            });
        }

        const addRoadTypeButtons = latestAsync(
            async () => {
                if (!$(roadTypeDropdownSelector).length || !isChecked('csRoadTypeButtonsCheckBox')) {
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
                const isPed = isPedestrianTypeSegment(segment);
                const isDisabled = Boolean($dropDown.find('wz-select')[0]?.disabled)
                    || $dropDown[0].getAttribute('disabled') === 'true';
                const $container = $('<div>', { id: 'csRoadTypeButtonsContainer', class: 'cs-rt-buttons-container' });
                const $street = $('<div>', { id: 'csStreetButtonContainer', class: 'cs-rt-buttons-group' });
                const $highway = $('<div>', { id: 'csHighwayButtonContainer', class: 'cs-rt-buttons-group' });
                const $otherDrivable = $('<div>', { id: 'csOtherDrivableButtonContainer', class: 'cs-rt-buttons-group' });
                const $nonDrivable = $('<div>', { id: 'csNonDrivableButtonContainer', class: 'cs-rt-buttons-group' });
                const $pedestrian = $('<div>', { id: 'csPedestrianButtonContainer', class: 'cs-rt-buttons-group' });
                const divs = {
                    streets: $street,
                    highways: $highway,
                    otherDrivable: $otherDrivable,
                    nonDrivable: $nonDrivable,
                    pedestrian: $pedestrian
                };
                Object.keys(roadTypeSettings).forEach(roadTypeKey => {
                    if (_settings.roadTypeButtons.includes(roadTypeKey)) {
                        const roadTypeSetting = roadTypeSettings[roadTypeKey];
                        if (!isDisabled && (roadTypeSetting.category === 'pedestrian') === isPed) {
                            const $div = divs[roadTypeSetting.category];
                            $div.append(
                                $('<button>', {
                                    type: 'button',
                                    class: `cs-rt-button cs-rt-button-${roadTypeKey}`,
                                    title: I18n.t('segment.road_types')[roadTypeSetting.id]
                                })
                                    .text(trans.roadTypeButtons[roadTypeKey].text)
                                    .on('click', () => {
                                        errorHandler(() => onRoadTypeButtonClick(roadTypeSetting.id));
                                    })
                            );
                        }
                    }
                });
                if (isPed) {
                    $container.append($pedestrian);
                } else {
                    $container.append($street).append($highway).append($otherDrivable).append($nonDrivable);
                }
                $dropDown.before($container);
            }
        );

        async function onRoadTypeButtonClick(roadType) {
            const segmentIds = await getSelectedSegments();
            const segments = await getSegments(segmentIds);

            // Temporarily remove this while bugs are worked out.
            // WS.SDKMultiActionHack.groupActions(() => {
            // Check for same roadType is necessary to prevent an error.
            for (const segment of segments.filter(s => s.roadType !== roadType)) {
                await sdk.DataModel.Segments.updateSegment({ segmentId: segment.id, roadType });
            }

            if (_settings.roadTypeButtons.map(rtb => roadTypeSettings[rtb].id).includes(roadType)) {
                const roadTypeSettingsMap = {
                    [roadTypeSettings.PLR.id]: _settings.setNewPLRCity,
                    [roadTypeSettings.PR.id]: _settings.setNewPRCity,
                    [roadTypeSettings.RR.id]: _settings.setNewRRCity,
                    [roadTypeSettings.PB.id]: _settings.setNewPBCity,
                    [roadTypeSettings.OR.id]: _settings.setNewORCity
                };
                const setting = roadTypeSettingsMap[roadType];

                if (!setting || setting === roadTypeDropdownOption.DEFAULT) {
                    return;
                }
                await setStreetAndCity(setting === roadTypeDropdownOption.CONNECTED_CITY, segmentIds);
            }
        }

        // Function to add an event listener to the chip select for the road type in compact mode
        function addCompactRoadTypeChangeEvents() {
            const chipSelect = document.querySelector(roadTypeChipSelector);
            if (!chipSelect || chipSelect.dataset.csChipListenerAttached) {
                return;
            }
            chipSelect.dataset.csChipListenerAttached = 'true';
            chipSelect.addEventListener('chipSelected', evt => {
                if (isChecked('csRoadTypeButtonsCheckBox')) {
                    errorHandler(() => onRoadTypeButtonClick(evt.detail.value));
                }
            });
        }

        // Function to add road type colors to the chips in compact mode
        function addCompactRoadTypeColors() {
            const chipSelect = document.querySelector(roadTypeChipSelector);
            if (!chipSelect) {
                return;
            }
            const compactColorsEnabled = isChecked('csAddCompactColorsCheckBox');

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

        // function isPLA(item) {
        //     return (item.model.type === 'venue') && item.model.attributes.categories.includes('PARKING_LOT');
        // }

        // function addParkingSpacesButtons() {
        //     const $dropDown = $(PARKING_SPACES_DROPDOWN_SELECTOR);
        //     const selItems = W.selectionManager.getSelectedFeatures();
        //     const item = selItems[0];

        //     // If it's not a PLA, exit.
        //     if (!isPLA(item)) return;

        //     $('#csParkingSpacesContainer').remove();
        //     const $div = $('<div>', { id: 'csParkingSpacesContainer' });
        //     const dropdownDisabled = $dropDown.attr('disabled') === 'disabled';
        //     const optionNodes = $(`${PARKING_SPACES_DROPDOWN_SELECTOR} option`);

        //     for (let i = 0; i < optionNodes.length; i++) {
        //         const $option = $(optionNodes[i]);
        //         const text = $option.text();
        //         const selected = $option.val() === $dropDown.val();
        //         $div.append(
        //             // TODO css
        //             $('<div>', {
        //                 class: `btn waze-btn waze-btn-white${selected ? ' waze-btn-blue' : ''}${dropdownDisabled ? ' disabled' : ''}`,
        //                 style: 'margin-bottom: 5px; height: 22px; padding: 2px 8px 0px 8px; margin-right: 3px;'
        //             })
        //                 .text(text)
        //                 .data('val', $option.val())
        //                 // eslint-disable-next-line func-names
        //                 .hover(() => { })
        //                 .click(function onParkingSpacesButtonClick() {
        //                     if (!dropdownDisabled) {
        //                         $(PARKING_SPACES_DROPDOWN_SELECTOR).val($(this).data('val')).change();
        //                         addParkingSpacesButtons();
        //                     }
        //                 })
        //         );
        //     }

        //     $dropDown.before($div);
        //     $dropDown.hide();
        // }

        // function addParkingCostButtons() {
        //     const $dropDown = $(PARKING_COST_DROPDOWN_SELECTOR);
        //     const selItems = W.selectionManager.getSelectedFeatures();
        //     const item = selItems[0];

        //     // If it's not a PLA, exit.
        //     if (!isPLA(item)) return;

        //     $('#csParkingCostContainer').remove();
        //     const $div = $('<div>', { id: 'csParkingCostContainer' });
        //     const dropdownDisabled = $dropDown.attr('disabled') === 'disabled';
        //     const optionNodes = $(`${PARKING_COST_DROPDOWN_SELECTOR} option`);
        //     for (let i = 0; i < optionNodes.length; i++) {
        //         const $option = $(optionNodes[i]);
        //         const text = $option.text();
        //         const selected = $option.val() === $dropDown.val();
        //         $div.append(
        //             $('<div>', {
        //                 class: `btn waze-btn waze-btn-white${selected ? ' waze-btn-blue' : ''}${dropdownDisabled ? ' disabled' : ''}`,
        //                 // TODO css
        //                 style: 'margin-bottom: 5px; height: 22px; padding: 2px 8px 0px 8px; margin-right: 4px;'
        //             })
        //                 .text(text !== '' ? text : '?')
        //                 .data('val', $option.val())
        //                 // eslint-disable-next-line func-names
        //                 .hover(() => { })
        //                 .click(function onParkingCostButtonClick() {
        //                     if (!dropdownDisabled) {
        //                         $(PARKING_COST_DROPDOWN_SELECTOR).val($(this).data('val')).change();
        //                         addParkingCostButtons();
        //                     }
        //                 })
        //         );
        //     }

        //     $dropDown.before($div);
        //     $dropDown.hide();
        // }

        const addSwapPrimaryNameButton = latestAsync(
            async () => {
                if (!isChecked('csAddSwapPrimaryNameCheckBox')) {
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
                if (addresses.length > 1 && (!arePrimaryStreetsEqual(addresses) || !areAltStreetsEqual(addresses))) {
                    return { primaryAddress: null };
                }

                if (!document.querySelector('span.alt-street-preview')) {
                    try {
                        await waitForElem('span.alt-street-preview');
                    } catch (ex) {
                        if (ex instanceof WaitForElementError) {
                            return null;
                        }
                        throw ex;
                    }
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
                        errorHandler(() => onSwapStreetNamesClick(streetId));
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

            // WS.SDKMultiActionHack.groupActions(() => {
            const changeWithCityName = isChecked('csSwapWholeAddressCheckBox');

            const newPrimaryStreet = await getOrCreateStreet(
                newPrimary.name,
                changeWithCityName ? newPrimary.cityId : currentPrimaryStreet.city.id
            );
            const primaryToAltStreet = await getOrCreateStreet(
                currentPrimaryStreet.street.name,
                changeWithCityName ? currentPrimaryStreet.city.id : newPrimary.cityId
            );

            const newAltStreetsIds = [
                ...currentAltStreets.map(alt => alt.id)
                    .filter(id => id !== selectedStreetId),
                primaryToAltStreet.id
            ];
            for (const segmentId of selectedSegments) {
                await sdk.DataModel.Segments.updateAddress({
                    segmentId,
                    addressData: {
                        primaryStreetId: newPrimaryStreet.id,
                        alternateStreetIds: newAltStreetsIds
                    }
                });
            }
            // });
        }

        const updateAddressButtons = latestAsync(
            async () => {
                if (!$(addressEditSelector).length) {
                    return null;
                }
                let enabledRemoveConfigs = [];
                if (isChecked('csAddRemoveAddressButtonCheckBox')) {
                    enabledRemoveConfigs = removeAddressButtonConfigs.filter(config => isChecked(config.checkboxId));
                }
                const showAltCity = isChecked('csAddAltCityButtonCheckBox');
                let selectedSegmentIds = [];
                if (enabledRemoveConfigs.length || showAltCity) {
                    selectedSegmentIds = await getSelectedSegments();
                }
                if (!selectedSegmentIds.length) {
                    return { removeButtons: [], showAltCity: false, hasHouseNumbers: false, primaryStreetsEqual: false };
                }

                let canEditPromise = false;
                if (enabledRemoveConfigs.length) {
                    canEditPromise = hasSegmentsPermission(selectedSegmentIds, 'EDIT_PROPERTIES');
                }
                let hasHouseNumbersPromise = false;
                if (enabledRemoveConfigs.some(config => config.removeStreet)) {
                    hasHouseNumbersPromise = getSegments(selectedSegmentIds)
                        .then(segments => segments.some(segment => segment.hasHouseNumbers));
                }
                let primaryStreetsEqualPromise = false;
                if (showAltCity) {
                    primaryStreetsEqualPromise = selectedSegmentIds.length <= 1
                        || getAddresses(selectedSegmentIds).then(arePrimaryStreetsEqual);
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
                if (renderAltCity) {
                    $container.append(createAddAltCityButton());
                } else if (showAltCity && removeButtons.length > 0) {
                    $container.append(createAddAltCityButton({ hidden: true }));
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

        async function onRemoveAddressButton({ removeStreet, removeCity }) {
            const selectedSegmentIds = await getSelectedSegments();
            if (!selectedSegmentIds.length) {
                return;
            }

            const addresses = await getAddresses(selectedSegmentIds);
            for (const [index, segmentId] of selectedSegmentIds.entries()) {
                const address = addresses[index];
                if (!address) {
                    continue;
                }
                const currentStreetName = address.street?.name ?? '';
                const currentCityName = address.city?.name ?? '';
                const streetName = removeStreet ? '' : currentStreetName;
                const cityName = removeCity ? '' : currentCityName;

                if (streetName === currentStreetName && cityName === currentCityName) {
                    continue;
                }

                await sdk.DataModel.Segments.updateAddress({
                    segmentId,
                    addressData: {
                        cityName,
                        streetName,
                        stateId: address.state?.id,
                        countryId: address.country?.id
                    }
                });
            }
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
                $btn.on('click', () => errorHandler(onClick));
            }
            return $btn;
        }

        async function onAddAltCityButtonClick() {
            const segmentId = (await getSelectedSegments())?.[0];
            if (segmentId == null) {
                return;
            }
            const addr = await sdk.DataModel.Segments.getAddress({ segmentId });

            $('wz-button.add-alt-street-btn').click();
            await waitForElem('wz-autocomplete.alt-street-name');

            // Set the street name field
            let result = await waitForShadowElem('wz-autocomplete.alt-street-name', 'wz-text-input');
            result.shadowElem.focus();
            result.shadowElem.value = addr?.street?.name ?? '';

            // Clear the city name field
            result = await waitForShadowElem('wz-autocomplete.alt-city-name', 'wz-text-input');
            result.shadowElem.focus();
            result.shadowElem.value = null;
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
                        eventHandler: () => errorHandler(onDataLoaded)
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
                    WazeWrap.Alerts.info(argsObject.scriptName, 'Panning to load off-screen segment data...', false, false, 2000);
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
            if (segment.junctionId != null) {
                return 'Cannot swap a roundabout segment.';
            }
            if (segment.hasClosures) {
                return 'Cannot swap a segment with active road closures.';
            }
            if (pathSegmentIds.has(segment.id)) {
                return 'Cannot swap a segment that is part of a path.';
            }
            if (junctionBoxSegmentIds.has(segment.id)
                || await sdk.DataModel.Segments.isContainedInBigJunction({ segmentId: segment.id })) {
                return 'Cannot swap a segment that is part of a junction box.';
            }
            const canDelete = await sdk.DataModel.Segments.hasPermissions({
                segmentId: segment.id,
                permission: 'DELETE'
            });
            if (!canDelete) {
                return 'You do not have permission to delete this segment.';
            }
            return null;
        }

        async function validateSegmentsForSwap(segments) {
            if (!isSameRoadCategory(segments)) {
                return 'Cannot swap a mixed selection of driving and pedestrian segments.';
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
            for (const segment of segments) {
                const error = await validateSegmentForSwap(segment, junctionBoxSegmentIds, pathSegmentIds);
                if (error) {
                    return error;
                }
            }
            return null;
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

            const junctions = [];
            let unloadedNodeCount = 0;

            for (const [nodeId, fallbackPoint] of endpointCandidates) {
                let node = await sdk.DataModel.Nodes.getById({ nodeId });
                if (!node) {
                    await loadAt(fallbackPoint, () => sdk.DataModel.Nodes.getById({ nodeId }));
                    node = await sdk.DataModel.Nodes.getById({ nodeId });
                }
                if (!node) {
                    unloadedNodeCount += 1;
                    continue;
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
                    junctions.push({ point: node.geometry, externalNeighborIds, selectedSegIds });
                } else if (selectedSegIds.length >= 2) {
                    junctions.push({ point: node.geometry, externalNeighborIds: [], selectedSegIds });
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
                    const baseError = 'This segment cannot be deleted.';
                    if (undoSteps === 0) {
                        return { idMap: null, error: baseError };
                    }
                    const rolledBack = await undoStepsCount(undoSteps);
                    return {
                        idMap: null,
                        error: rolledBack
                            ? `${baseError} Previous deletions were undone.`
                            : `${baseError} Reload without saving to restore previously deleted segments.`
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
                            ? 'Failed to recreate segment. Deletion was undone.'
                            : 'Segment was deleted but could not be recreated. Reload without saving to restore it.'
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

        async function restoreSegmentsFromSnapshots(snapshots, idMap) {
            let hasAddressFailure = false;
            let hasAttributeFailure = false;
            let failedHouseNumbers = 0;

            for (const snapshot of snapshots) {
                const newSegmentId = idMap.get(snapshot.id);
                if (!(await errorHandler(() => restoreAddressFromSnapshot(newSegmentId, snapshot)))) {
                    hasAddressFailure = true;
                }
                if (!(await errorHandler(() => restoreAttributesFromSnapshot(newSegmentId, snapshot)))) {
                    hasAttributeFailure = true;
                }
                for (const houseNumber of snapshot.houseNumbers) {
                    const added = await errorHandler(() => sdk.DataModel.HouseNumbers.addHouseNumber({
                        number: houseNumber.number,
                        point: houseNumber.geometry,
                        segmentId: newSegmentId
                    }));
                    if (!added) {
                        failedHouseNumbers += 1;
                    }
                }
            }

            const warnings = [];
            if (hasAddressFailure) {
                warnings.push('Could not restore the segment address.');
            }
            if (hasAttributeFailure) {
                warnings.push('Could not restore all segment attributes (direction, elevation, or lock).');
            }
            if (failedHouseNumbers > 0) {
                warnings.push(`Could not restore ${failedHouseNumbers} house number(s).`);
            }
            return warnings;
        }

        async function reconnectJunctions(junctions, idMap, loadAt) {
            let failedJunctionCount = 0;

            // Visit the most recently loaded boundary junction first to avoid an extra pan on long segments.
            for (const { point, externalNeighborIds, selectedSegIds } of [...junctions].reverse()) {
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
                    let connected = false;
                    for (const anchorId of anchors) {
                        connected = await errorHandler(() => sdk.DataModel.Segments.connectSegments({
                            segmentIds: [targetId, anchorId],
                            point
                        }));
                        if (connected) {
                            break;
                        }
                    }
                    if (!connected) {
                        allConnected = false;
                    }
                }

                if (!allConnected) {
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
                if (!swapPedestrianPermitted || !isChecked('csAddSwapPedestrianButtonCheckBox')) {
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
                    title: trans.prefs.showSwapDrivingWalkingButton_Title,
                    'aria-label': trans.prefs.showSwapDrivingWalkingButton_Title
                }).append(`
                    <i class="w-icon w-icon-walk" aria-hidden="true"></i>
                    <i class="w-icon w-icon-arrow-two-way cs-swap-ped-arrow" aria-hidden="true"></i>
                    <i class="w-icon w-icon-car" aria-hidden="true"></i>
                `)
                    .on('click', () => errorHandler(onSwapPedestrianButtonClick));

                const $container = $('<div>', {
                    id: CONTAINER_ID,
                    class: 'cs-swap-ped-container'
                }).append($button);

                $label.after($container);
            }
        );

        let isSwappingSegments = false;

        async function onSwapPedestrianButtonClick() {
            if (isSwappingSegments) {
                return;
            }

            isSwappingSegments = true;
            const $swapButton = $('#csBtnSwapPedestrianRoadType');
            $swapButton.prop('disabled', true);

            const viewport = createSwapViewport();
            let newSegmentIds = [];

            try {
                if (!(await confirmPedestrianSwap())) {
                    return;
                }

                const selectedSegmentIds = await getSelectedSegments();
                if (!selectedSegmentIds?.length) {
                    return;
                }

                const originalSegments = await getSegments(selectedSegmentIds);
                if (originalSegments.length !== selectedSegmentIds.length) {
                    return;
                }

                const validationError = await validateSegmentsForSwap(originalSegments);
                if (validationError) {
                    WazeWrap.Alerts.error(argsObject.scriptName, validationError);
                    return;
                }

                await viewport.fitSegments(originalSegments);
                const plan = await captureSwapPlan(originalSegments, viewport.loadAt);
                const newRoadType = isPedestrianTypeSegment(originalSegments[0])
                    ? wmeRoadType.STREET
                    : wmeRoadType.WALKING_TRAIL;

                const replacement = await replaceSegments(plan.snapshots, newRoadType);
                if (replacement.error) {
                    WazeWrap.Alerts.error(argsObject.scriptName, replacement.error);
                    return;
                }
                newSegmentIds = Array.from(replacement.idMap.values());

                const warnings = await restoreSegmentsFromSnapshots(plan.snapshots, replacement.idMap);
                const failedJunctionCount = await reconnectJunctions(plan.junctions, replacement.idMap, viewport.loadAt);
                const totalFailedJunctions = plan.unloadedNodeCount + failedJunctionCount;
                if (totalFailedJunctions > 0) {
                    warnings.push(`${totalFailedJunctions} junction(s) could not be automatically reconnected.`);
                }
                if (warnings.length > 0) {
                    WazeWrap.Alerts.warning(argsObject.scriptName, warnings.join('<br>'));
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
            return Promise.all(segmentIds.map(segmentId => sdk.DataModel.Segments.getById({ segmentId })))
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
            return street ?? await sdk.DataModel.Streets.addStreet({ streetName, cityId });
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

        async function initUserPanel() {
            const $roadTypesDiv = $('<div>', { class: 'csRoadTypeButtonsCheckBoxContainer cs-nested-group' });
            $roadTypesDiv.append(
                createSettingsCheckbox('csUseOldRoadColorsCheckBox', 'useOldRoadColors', trans.prefs.useOldRoadColors)
            );
            Object.keys(roadTypeSettings).forEach(roadTypeAbbr => {
                const roadType = roadTypeSettings[roadTypeAbbr];
                const id = `cs${roadTypeAbbr}CheckBox`;
                const title = I18n.t('segment.road_types')[roadType.id];
                const $roadTypeContainer = createSettingsCheckbox(id, 'roadType', title, null, {
                    'data-road-type': roadTypeAbbr
                });
                $roadTypesDiv.append($roadTypeContainer);
                if (['PLR', 'PR', 'RR', 'PB', 'OR'].includes(roadTypeAbbr)) { // added RR & PB by jm6087
                    const options = [
                        { value: roadTypeDropdownOption.DEFAULT, text: trans.prefs.setCityToDefault },
                        { value: roadTypeDropdownOption.NONE, text: trans.prefs.setStreetCityToNone },
                        { value: roadTypeDropdownOption.CONNECTED_CITY, text: trans.prefs.setCityToConnectedSegCity }
                    ];
                    $roadTypeContainer.append(
                        createSettingsDropdown(
                            `csSet${roadTypeAbbr}CityDropdown`,
                            `setNew${roadTypeAbbr}City`,
                            '',
                            options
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
                    $roadTypesDiv,
                    createSettingsCheckbox(
                        'csAddCompactColorsCheckBox',
                        'addCompactColors',
                        trans.prefs.addCompactColors
                    ),
                    createSettingsCheckbox(
                        'csHideUncheckedRoadTypeButtonsCheckBox',
                        'hideUncheckedRoadTypeButtons',
                        trans.prefs.hideUncheckedRoadTypeButtons
                    )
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
                    $('<div>').text(`v. ${argsObject.scriptVersion}${argsObject.scriptName.toLowerCase().includes('beta') ? ' beta' : ''}`),
                    $('<div>').append(
                        $('<a>', { href: argsObject.forumUrl, target: '_blank', rel: 'noopener' })
                            .text(trans.prefs.discussionForumLinkText)
                            .append($('<i>', { class: 'w-icon w-icon-external-link w-icon-xs', 'aria-hidden': 'true' }))
                    )
                )
            );

            const { tabLabel, tabPane } = await sdk.Sidebar.registerScriptTab();
            $(tabLabel).text('CS');
            $(tabPane).append($panel);

            const nestedContainers = {
                csRoadTypeButtonsCheckBox: '.csRoadTypeButtonsCheckBoxContainer',
                csAddRemoveAddressButtonCheckBox: '.csAddRemoveAddressButtonCheckBoxContainer',
                csAddSwapPrimaryNameCheckBox: '.csAddSwapPrimaryNameCheckBoxContainer'
            };

            $('.csSettingsControl').on('change', function onSettingsCheckChanged() {
                const { checked } = this;
                const $this = $(this);
                const settingName = $this.data('setting-name');
                $this.siblings('.csDropdownContainer').toggle(checked);
                if (nestedContainers[this.id]) {
                    $(nestedContainers[this.id]).toggle(checked);
                }

                if (settingName === 'roadType') {
                    const roadType = $this.data('road-type');
                    const array = _settings.roadTypeButtons;
                    const index = array.indexOf(roadType);
                    if (checked && index === -1) {
                        array.push(roadType);
                    } else if (!checked && index !== -1) {
                        array.splice(index, 1);
                    }
                } else if (settingName.includes('setNew') && settingName.includes('City')) {
                    _settings[settingName] = $this.val();
                } else {
                    _settings[settingName] = checked;
                }

                if (settingName === 'useOldRoadColors' || settingName === 'addCompactColors') {
                    injectCss();
                }
                if (this.tagName !== 'SELECT') {
                    errorHandler(updateControls);
                }
                errorHandler(saveSettingsToStorage);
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
            if (titleText) {
                labelText += '*';
            }
            $('<label>', { for: id }).text(labelText).appendTo($container);
            if (titleText) {
                $container.attr({ title: titleText });
            }
            if (optionalAttributes) {
                $input.attr(optionalAttributes);
            }
            return $container;
        }

        function createSettingsDropdown(id, settingName, titleText, options, optionalAttributes) {
            const $container = $('<div>', { class: 'csDropdownContainer' });
            const $select = $('<select>', {
                class: 'csSettingsControl',
                id,
                'data-setting-name': settingName
            }).appendTo($container);
            if (titleText) {
                $container.attr({ title: titleText });
            }
            if (optionalAttributes) {
                $select.attr(optionalAttributes);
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
            // if ($(PARKING_SPACES_DROPDOWN_SELECTOR).length > 0 && isChecked('csParkingSpacesButtonsCheckBox')) {
            //     addParkingSpacesButtons(); // TODO - add option setting
            // }
            // if ($(PARKING_COST_DROPDOWN_SELECTOR).length > 0 && isChecked('csParkingCostButtonsCheckBox')) {
            //     addParkingCostButtons(); // TODO - add option setting
            // }
        }

        function replaceWord(target, searchWord, replaceWithWord) {
            return target.replace(new RegExp(`\\b${searchWord}\\b`, 'g'), replaceWithWord);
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
                for (let idx = 0; idx < substrings.length; idx++) {
                    const substring = substrings[idx];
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

        function getTranslationObject() {
            if (argsObject.useDefaultTranslation) {
                return defaultTranslation;
            }
            let locale = I18n.currentLocale().toLowerCase();
            if (!argsObject.translations.hasOwnProperty(locale)) {
                locale = 'en-us';
            }
            const loaded = argsObject.translations[locale] ?? {};
            return {
                ...defaultTranslation,
                ...loaded,
                roadTypeButtons: { ...defaultTranslation.roadTypeButtons, ...loaded.roadTypeButtons },
                prefs: { ...defaultTranslation.prefs, ...loaded.prefs }
            };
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
                WazeWrap.Alerts.info('WME ClickSaver', `Map center coordinate copied to clipboard:\n${output}`, false, false, 2000);
                // console.debug('Map coordinates copied to clipboard:', center);
            } catch (err) {
                console.error('Failed to copy map center coordinates to clipboard: ', err);
            }
        }

        async function onToggleDrawNewRoadsAsTwoWayShortcut() {
            const options = await sdk.Settings.getUserSettings();
            options.isCreateRoadsAsTwoWay = !options.isCreateRoadsAsTwoWay;
            await sdk.Settings.setUserSettings(options);
            WazeWrap.Alerts.info('WME ClickSaver', `New segments will be drawn as <b>${options.isCreateRoadsAsTwoWay ? 'two-way' : 'one-way'}</b>.`, false, false, 2000);
        }

        async function createShortcut(shortcutId, description, callback) {
            let shortcutKeys = _settings.shortcuts?.[shortcutId] ?? null;
            if (shortcutKeys && await sdk.Shortcuts.areShortcutKeysInUse({ shortcutKeys })) {
                shortcutKeys = null;
            }
            await sdk.Shortcuts.createShortcut({
                shortcutId,
                shortcutKeys,
                description,
                callback
            });
        }

        const hideUncheckedRoadTypeButtons = latestAsync(
            async () => {
                if (!document.querySelector(roadTypeChipSelector)) {
                    return null;
                }
                if (!isChecked('csHideUncheckedRoadTypeButtonsCheckBox')) {
                    return { hide: false, checkedRoadTypes: null };
                }

                const selection = await getSelectedSegments();
                if (!selection?.length) {
                    return null;
                }
                const selectedRoadTypes = (await getSegments(selection))
                    .map(segment => segment.roadType);

                const checkedRoadTypes = new Set(
                    _settings.roadTypeButtons
                        .map(roadType => roadTypeSettings[roadType].id)
                        .concat(selectedRoadTypes)
                );
                return { hide: true, checkedRoadTypes };
            },
            ({ hide, checkedRoadTypes }) => {
                // eslint-disable-next-line func-names
                $(roadTypeChipItemSelector).each(function() {
                    const $chipItem = $(this.closest('wz-tooltip') ?? this);
                    if (!hide) {
                        $chipItem.removeClass('cs-hidden-chip');
                        return;
                    }
                    const buttonValue = this.value;
                    if (buttonValue === 'MIXED') {
                        $chipItem.removeClass('cs-hidden-chip');
                        return;
                    }
                    $chipItem.toggleClass('cs-hidden-chip', !checkedRoadTypes.has(Number(buttonValue)));
                });
            }
        );

        async function init() {
            logDebug('Initializing...');

            trans = getTranslationObject();

            document.addEventListener('paste', onPaste);

            swapPedestrianPermitted = await isSwapPedestrianPermitted();
            await sdk.Events.trackDataModelEvents({ dataModelName: 'segments' });
            sdk.Events.on({
                eventName: 'wme-data-model-objects-changed',
                eventHandler: () => errorHandler(onSegmentsChanged)
            });
            sdk.Events.on({
                eventName: 'wme-selection-changed',
                eventHandler: () => errorHandler(updateControls)
            });

            const matchesOrContains = (node, selector) => {
                return node.matches(selector) || Boolean(node.querySelector(selector));
            };

            // check for changes in the edit-panel
            const observer = new MutationObserver(mutations => errorHandler(async () => {
                let hasDropdown = false;
                let hasChips = false;
                let hasAddressEdit = false;
                let hasAltStreets = false;

                for (const mutation of mutations) {
                    for (const addedNode of mutation.addedNodes) {
                        if (addedNode.nodeType !== Node.ELEMENT_NODE) {
                            continue;
                        }
                        // Checks to identify if this is a segment in regular display mode.
                        if (!hasDropdown && matchesOrContains(addedNode, roadTypeDropdownSelector)) {
                            hasDropdown = true;
                        }
                        // Checks to identify if this is a segment in compact display mode.
                        if (!hasChips && matchesOrContains(addedNode, roadTypeChipSelector)) {
                            hasChips = true;
                        }
                        // if (addedNode.querySelector(PARKING_SPACES_DROPDOWN_SELECTOR) && isChecked('csParkingSpacesButtonsCheckBox')) {
                        //     addParkingSpacesButtons();
                        // }
                        // if (addedNode.querySelector(PARKING_COST_DROPDOWN_SELECTOR)
                        //     && isChecked('csParkingCostButtonsCheckBox')) {
                        //     addParkingCostButtons();
                        // }
                        if (!hasAddressEdit && matchesOrContains(addedNode, 'div.address-edit')) {
                            hasAddressEdit = true;
                        }
                        if (!hasAltStreets && matchesOrContains(addedNode, '.alt-streets, span.alt-street-preview')) {
                            hasAltStreets = true;
                        }
                    }
                }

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
            }));

            const editPanel = document.getElementById('edit-panel');
            // Cancel button doesn't change the datamodel so re-add the swap arrow on cancel click
            $(editPanel).on('click', '.alt-address-cancel-button', () => {
                if (isChecked('csAddSwapPrimaryNameCheckBox')) {
                    errorHandler(addSwapPrimaryNameButton);
                }
            });
            observer.observe(editPanel, { childList: true, subtree: true });
            await initUserPanel();
            loadSettingsFromStorage();
            injectCss();
            await errorHandler(() => createShortcut('toggleTwoWaySegDrawingShortcut', 'Toggle new segment two-way drawing', onToggleDrawNewRoadsAsTwoWayShortcut));
            await errorHandler(() => createShortcut('copyCoordinatesShortcut', 'Copy map center coordinates', onCopyCoordinatesShortcut));
            window.addEventListener('beforeunload', writeSettingsToStorage, false);
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'hidden') errorHandler(saveSettingsToStorage);
            });
            errorHandler(updateControls); // In case of PL w/ segments selected.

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
            if ($('wz-button.do-login').length) {
                $('wz-button.do-login').click();
                return;
            }
            setTimeout(skipLoginDialog, 100, ++tries);
        }
        skipLoginDialog();

        sdk = await bootstrap({ mode: 'async', scriptUpdateMonitor: { downloadUrl } });

        init().catch(ex => console.error(`${argsObject.scriptName}: Initialization failed.`, ex));
    } // END clicksaver function (used to be injected, now just runs as a function)

    // function exists(...objects) {
    //     return objects.every(object => typeof object !== 'undefined' && object !== null);
    // }

    function injectScript(argsObject) {
        // 3/31/2023 - removing script injection due to loading errors that I can't track down ("require is not defined").
        // Not sure if injection is needed anymore. I believe it was to get around an issue with Greasemonkey / Firefox.
        clicksaver(argsObject);
        // if (exists(require, $)) {
        //     GM_addElement('script', {
        //         textContent: `(function(){${clicksaver.toString()}\n clicksaver(${JSON.stringify(argsObject).replace('\'', '\\\'')})})();`
        //     });
        // } else {
        //     setTimeout(() => injectScript(argsObject), 250);
        // }
    }

    function setValue(object, path, value) {
        const pathParts = path.split('.');
        for (let i = 0; i < pathParts.length - 1; i++) {
            const pathPart = pathParts[i];
            if (pathPart in object) {
                object = object[pathPart];
            } else {
                object[pathPart] = {};
                object = object[pathPart];
            }
        }
        object[pathParts[pathParts.length - 1]] = value;
    }

    function convertTranslationsArrayToObject(arrayIn) {
        const translations = {};
        let iRow;
        let iCol;
        const languages = arrayIn[0].map(lang => lang.toLowerCase());
        for (iCol = 1; iCol < languages.length; iCol++) {
            translations[languages[iCol]] = {};
        }
        for (iRow = 1; iRow < arrayIn.length; iRow++) {
            const row = arrayIn[iRow];
            const propertyPath = row[0];
            for (iCol = 1; iCol < row.length; iCol++) {
                setValue(translations[languages[iCol]], propertyPath, row[iCol]);
            }
        }
        return translations;
    }

    function loadTranslations() {
        if (typeof $ === 'undefined') {
            setTimeout(loadTranslations, 250);
            console.debug('ClickSaver:', 'jQuery not ready. Retry loading translations...');
        } else {
            // This call retrieves the data from the translations spreadsheet and then injects
            // the main code into the page.  If the spreadsheet call fails, the default English
            // translation is used.
            const args = {
                scriptName,
                scriptVersion,
                forumUrl
            };
            $.getJSON(`${translationsUrl}?${DEC(apiKey)}`).then(res => {
                args.translations = convertTranslationsArrayToObject(res.values);
                console.debug('ClickSaver:', 'Translations loaded.');
            }).fail(() => {
                console.error('ClickSaver: Error loading translations spreadsheet. Using default translation (English).');
                args.useDefaultTranslation = true;
            }).always(() => {
                // Leave this document.ready function. Some people randomly get a "require is not defined" error unless the injectMain function
                // is called late enough.  Even with a "typeof require !== 'undefined'" check.
                $(document).ready(() => {
                    injectScript(args);
                });
            });
        }
    }

    function sandboxBootstrap() {
        if (WazeWrap?.Ready) {
            WazeWrap.Interface.ShowScriptUpdate(scriptName, scriptVersion, updateMessage, forumUrl);
        } else {
            setTimeout(sandboxBootstrap, 250);
        }
    }

    // Go ahead and start loading translations, and inject the main code into the page.
    loadTranslations();

    // Start the "sandboxed" code.
    sandboxBootstrap();
})();

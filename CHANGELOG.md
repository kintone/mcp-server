# Changelog

## [1.13.0](https://github.com/kintone/mcp-server/compare/1.12.0...1.13.0) (2026-12-11)


### Features

* add kintone-patch-form-layout to change part of the form layout ([#623](https://github.com/kintone/mcp-server/issues/623)) ([959927e](https://github.com/kintone/mcp-server/commit/959927eec56d8a9525f260caab0466f02281d5cd))
* require assignee and revision in kintone-update-statuses records ([#624](https://github.com/kintone/mcp-server/issues/624)) ([53ad895](https://github.com/kintone/mcp-server/commit/53ad8958b7b51ed46a5e53ce59b75fbfd890d464))
* take kintone-add-records field values as flat lists ([#625](https://github.com/kintone/mcp-server/issues/625)) ([f401f99](https://github.com/kintone/mcp-server/commit/f401f99325403f8d0259b5502ee8e1ad8b324a5c))
* take kintone-update-records field values as flat lists ([#626](https://github.com/kintone/mcp-server/issues/626)) ([457d853](https://github.com/kintone/mcp-server/commit/457d853ac9f11c29774204bf2b713b067e9bdf7f))


### Bug Fixes

* accept the instructions kintone returns on process statuses ([#635](https://github.com/kintone/mcp-server/issues/635)) ([cd494ae](https://github.com/kintone/mcp-server/commit/cd494ae8c68a6fbb36b1fa67409b75b1dbcbe197))
* **deps:** update cross-spawn past its advisory [security] ([#628](https://github.com/kintone/mcp-server/issues/628)) ([80c9df4](https://github.com/kintone/mcp-server/commit/80c9df4fc27f22523278250f750121485ecb00d7))
* update Node.js in the Docker image to v22.24.0 ([#637](https://github.com/kintone/mcp-server/issues/637)) ([f1bc1cb](https://github.com/kintone/mcp-server/commit/f1bc1cbf82fa2725e97b209c721773b8f34f9c21))

## [1.12.0](https://github.com/kintone/mcp-server/compare/1.11.4...1.12.0) (2026-12-03)


### Features

* advertise tool annotations for every tool ([#622](https://github.com/kintone/mcp-server/issues/622)) ([f89e341](https://github.com/kintone/mcp-server/commit/f89e3418579c654599b4f35f890ffb27f47158e9))

## [1.11.4](https://github.com/kintone/mcp-server/compare/1.11.3...1.11.4) (2026-11-12)


### Bug Fixes

* **deps:** bump node-forge past its advisories [security] ([#612](https://github.com/kintone/mcp-server/issues/612)) ([10813a2](https://github.com/kintone/mcp-server/commit/10813a21bdb064ee82e9c3275de4a4c333914af8))
* update Node.js in the Docker image to v22.23.5 ([#613](https://github.com/kintone/mcp-server/issues/613)) ([5ba6bea](https://github.com/kintone/mcp-server/commit/5ba6bea755f05b44249b7eb5a02249a4623ca835))

## [1.11.3](https://github.com/kintone/mcp-server/compare/1.11.2...1.11.3) (2026-11-10)


### Bug Fixes

* **deps:** update dependency @modelcontextprotocol/sdk to v1.32.2 ([#607](https://github.com/kintone/mcp-server/issues/607)) ([276b41b](https://github.com/kintone/mcp-server/commit/276b41b5147d031a089b7103ed33fdd4adec31b3))

## [1.11.2](https://github.com/kintone/mcp-server/compare/1.11.1...1.11.2) (2026-10-26)


### Bug Fixes

* **deps:** update zod to 4.6.7 and pin body-parser past their advisories [security] ([#589](https://github.com/kintone/mcp-server/issues/589)) ([59d63b4](https://github.com/kintone/mcp-server/commit/59d63b4d82c411886b8d44a422a9b58ac2a7532f))

## [1.11.1](https://github.com/kintone/mcp-server/compare/1.11.0...1.11.1) (2026-10-22)


### Bug Fixes

* run the Docker image on Node.js 22.23.4 with the updated root certificate store ([#585](https://github.com/kintone/mcp-server/issues/585)) ([bd501a3](https://github.com/kintone/mcp-server/commit/bd501a367b8552bf591ce0ad76d4772dc1a8d730))

## [1.11.0](https://github.com/kintone/mcp-server/compare/1.10.0...1.11.0) (2026-10-16)


### Features

* add kintone-get-customization tool ([#582](https://github.com/kintone/mcp-server/issues/582)) ([0cba1c5](https://github.com/kintone/mcp-server/commit/0cba1c5dad26f80500655767d0127ce16a5bc5bd))


### Bug Fixes

* let clients call tools whose required array items declare required ([#577](https://github.com/kintone/mcp-server/issues/577)) ([254a3ce](https://github.com/kintone/mcp-server/commit/254a3ce5bbd829310d0aa14ddc90d55413ccdc01))

## [1.10.0](https://github.com/kintone/mcp-server/compare/1.9.4...1.10.0) (2026-10-13)


### Features

* add includeSynonyms parameter to kintone-search tool ([#569](https://github.com/kintone/mcp-server/issues/569)) ([efe320f](https://github.com/kintone/mcp-server/commit/efe320f224b63ea94cbab611740a938743ffd8af))


### Bug Fixes

* **deps:** update @modelcontextprotocol/sdk to 1.32.1 past the OAuth issuer advisory ([#578](https://github.com/kintone/mcp-server/issues/578)) ([9ef1784](https://github.com/kintone/mcp-server/commit/9ef17842be49d5f2252ef473ad2dbc8de5acdbda))

## [1.9.4](https://github.com/kintone/mcp-server/compare/1.9.3...1.9.4) (2026-10-01)


### Bug Fixes

* **deps:** pin fast-uri and brace-expansion past their advisories [security] ([#572](https://github.com/kintone/mcp-server/issues/572)) ([4480c9a](https://github.com/kintone/mcp-server/commit/4480c9a906b26aa479bdb92d022a07b946239d82))

## [1.9.3](https://github.com/kintone/mcp-server/compare/1.9.2...1.9.3) (2026-08-19)


### Bug Fixes

* **deps:** update dependency file-type to v22.0.2 ([#556](https://github.com/kintone/mcp-server/issues/556)) ([708b360](https://github.com/kintone/mcp-server/commit/708b360add1f8bc98e64b018b8407dc5e819c601))

## [1.9.2](https://github.com/kintone/mcp-server/compare/1.9.1...1.9.2) (2026-08-19)


### Bug Fixes

* advertise tool schemas as JSON Schema 2020-12 ([#549](https://github.com/kintone/mcp-server/issues/549)) ([dea2ba1](https://github.com/kintone/mcp-server/commit/dea2ba17e72addf9c096c5260cde6f1265474ac3))

## [1.9.1](https://github.com/kintone/mcp-server/compare/1.9.0...1.9.1) (2026-07-23)


### Bug Fixes

* **deps:** add pnpm override for fast-uri (CVE-2026-13676, CVE-2026-16221) ([#524](https://github.com/kintone/mcp-server/issues/524)) ([c54384e](https://github.com/kintone/mcp-server/commit/c54384e459d8383a88b3df4dd7935a6894d51ad4))

## [1.9.0](https://github.com/kintone/mcp-server/compare/1.8.2...1.9.0) (2026-07-21)


### Features

* add kintone-delete-space tool ([#503](https://github.com/kintone/mcp-server/issues/503)) ([3e82951](https://github.com/kintone/mcp-server/commit/3e82951a13d8dfc2c6981a5b2fb37ada28129360))

## [1.8.2](https://github.com/kintone/mcp-server/compare/1.8.1...1.8.2) (2026-07-09)


### Bug Fixes

* mask credentials in proxy URL error message ([#499](https://github.com/kintone/mcp-server/issues/499)) ([c3f5064](https://github.com/kintone/mcp-server/commit/c3f5064e88313571ba26c212a89eb84b89fb00d1))

## [1.8.1](https://github.com/kintone/mcp-server/compare/1.8.0...1.8.1) (2026-07-08)


### Bug Fixes

* **deps:** update dependency @kintone/rest-api-client to v6.2.1 ([#501](https://github.com/kintone/mcp-server/issues/501)) ([c45bec9](https://github.com/kintone/mcp-server/commit/c45bec9579f943a5f96a8947aa784fdae8bea101))

## [1.8.0](https://github.com/kintone/mcp-server/compare/1.7.0...1.8.0) (2026-07-07)


### Features

* add add-space-from-template tool ([#449](https://github.com/kintone/mcp-server/issues/449)) ([bd799dc](https://github.com/kintone/mcp-server/commit/bd799dc2abd127decdd2c37bc76567724eaac51d))

## [1.7.0](https://github.com/kintone/mcp-server/compare/1.6.0...1.7.0) (2026-06-30)


### Features

* add update-space tool ([#467](https://github.com/kintone/mcp-server/issues/467)) ([b5f382d](https://github.com/kintone/mcp-server/commit/b5f382d36df57445c254f7f2411cc5e5e73eec9c))

## [1.6.0](https://github.com/kintone/mcp-server/compare/1.5.0...1.6.0) (2026-06-23)


### Features

* add get space tool ([#435](https://github.com/kintone/mcp-server/issues/435)) ([24fe1a9](https://github.com/kintone/mcp-server/commit/24fe1a9a64e2cacd2dfd8e58baf6f8c5f36faa90))

## [1.5.0](https://github.com/kintone/mcp-server/compare/1.4.0...1.5.0) (2026-06-02)


### Features

* add kintone record comment tools (get/add) ([#414](https://github.com/kintone/mcp-server/issues/414)) ([d2ae555](https://github.com/kintone/mcp-server/commit/d2ae55519c1312e38fe4666f853086b44458fadc))


### Bug Fixes

* **deps:** update dependency @modelcontextprotocol/sdk to v1.29.0 ([#317](https://github.com/kintone/mcp-server/issues/317)) ([1688179](https://github.com/kintone/mcp-server/commit/168817913c7a7927dc7304cce949e0efbcaa6793))
* remove stray console.log polluting MCP stdio stream ([#463](https://github.com/kintone/mcp-server/issues/463)) ([ab15d5a](https://github.com/kintone/mcp-server/commit/ab15d5a9525d45e64d2e8396d0ae568a20671d2f))
* use --node-linker=hoisted instead of --shamefully-hoist ([#459](https://github.com/kintone/mcp-server/issues/459)) ([a276b1c](https://github.com/kintone/mcp-server/commit/a276b1ca4939b68f858a2ddbb2186efccb57adc2))

## [1.4.0](https://github.com/kintone/mcp-server/compare/1.3.15...1.4.0) (2026-05-27)


### Features

* add search tool ([#440](https://github.com/kintone/mcp-server/issues/440)) ([011538e](https://github.com/kintone/mcp-server/commit/011538e98c8f74ea04fcdb0cd44df61a32332370))

## [1.3.15](https://github.com/kintone/mcp-server/compare/1.3.14...1.3.15) (2026-05-24)


### Bug Fixes

* **deps:** update dependency @kintone/rest-api-client to v6.1.7 ([#444](https://github.com/kintone/mcp-server/issues/444)) ([2eb757d](https://github.com/kintone/mcp-server/commit/2eb757de4a0e58fe4b8d23c487d63ba008bc05cb))

## [1.3.14](https://github.com/kintone/mcp-server/compare/1.3.13...1.3.14) (2026-05-19)


### Bug Fixes

* **ci:** keep working tree clean when Takumi Guard configures registry ([#437](https://github.com/kintone/mcp-server/issues/437)) ([1e724be](https://github.com/kintone/mcp-server/commit/1e724bece399ed5e31ce8ef471fe2705fcb7623f))
* **deps:** update dependency file-type to v22 ([#379](https://github.com/kintone/mcp-server/issues/379)) ([131ae25](https://github.com/kintone/mcp-server/commit/131ae2537dea4282996d0338e2f6bfa46efefcc7))

## [1.3.13](https://github.com/kintone/mcp-server/compare/1.3.12...1.3.13) (2026-04-20)


### Bug Fixes

* **deps:** update dependency @kintone/rest-api-client to v6.1.6 ([#406](https://github.com/kintone/mcp-server/issues/406)) ([20ec0bd](https://github.com/kintone/mcp-server/commit/20ec0bdc197d183a21f39fd3a6e611cdeeb48735))

## [1.3.12](https://github.com/kintone/mcp-server/compare/1.3.11...1.3.12) (2026-04-12)


### Bug Fixes

* **deps:** update dependency @kintone/rest-api-client to v6.1.5 ([#398](https://github.com/kintone/mcp-server/issues/398)) ([4c042fe](https://github.com/kintone/mcp-server/commit/4c042feed15179bca5efe6a3017c57c79af37cdc))

## [1.3.11](https://github.com/kintone/mcp-server/compare/1.3.10...1.3.11) (2026-04-08)


### Bug Fixes

* fix dependencies versions ([#385](https://github.com/kintone/mcp-server/issues/385)) ([aaa4ca7](https://github.com/kintone/mcp-server/commit/aaa4ca7bd31af257cb1408ed470f8f95d797ed91))

## [1.3.10](https://github.com/kintone/mcp-server/compare/1.3.9...1.3.10) (2026-03-31)


### Bug Fixes

* **deps:** update dependency file-type to ^21.3.4 ([#372](https://github.com/kintone/mcp-server/issues/372)) ([d7c11a1](https://github.com/kintone/mcp-server/commit/d7c11a1cf43c22bebb1fa04d0159d1036d15e6eb))
* fix properties parameter schema to require lookup property ([#368](https://github.com/kintone/mcp-server/issues/368)) ([4c00f35](https://github.com/kintone/mcp-server/commit/4c00f35f677876913fef1a705494191fd3733859))
* update rest-api-client version ([#380](https://github.com/kintone/mcp-server/issues/380)) ([8060707](https://github.com/kintone/mcp-server/commit/8060707c0829de81109d306516a7ee7d329f4ffd))

## [1.3.9](https://github.com/kintone/mcp-server/compare/1.3.8...1.3.9) (2026-03-24)


### Bug Fixes

* **deps:** update dependency file-type to ^21.3.3 ([#361](https://github.com/kintone/mcp-server/issues/361)) ([c904e5e](https://github.com/kintone/mcp-server/commit/c904e5e577d73d052efce8264411c0d8934d4c8a))

## [1.3.8](https://github.com/kintone/mcp-server/compare/1.3.7...1.3.8) (2026-03-17)


### Bug Fixes

* **deps:** update dependency @kintone/rest-api-client to ^6.1.3 ([#352](https://github.com/kintone/mcp-server/issues/352)) ([de19901](https://github.com/kintone/mcp-server/commit/de199010a183bf60ebdc02f2ee0719da14d78155))
* **deps:** update dependency file-type to ^21.3.1 ([#344](https://github.com/kintone/mcp-server/issues/344)) ([1839f47](https://github.com/kintone/mcp-server/commit/1839f47ae19ff65abd8bcd9a29c744beb94a04d7))
* **deps:** update dependency file-type to ^21.3.2 ([#355](https://github.com/kintone/mcp-server/issues/355)) ([681acec](https://github.com/kintone/mcp-server/commit/681acec251216af5465c3e59bcebe69169eabbdf))
* **deps:** update dependency file-type to v21.3.2 [security] ([#348](https://github.com/kintone/mcp-server/issues/348)) ([ef6bfb1](https://github.com/kintone/mcp-server/commit/ef6bfb1d9742dc332cfb36892cdfbac8e6187db0))

## [1.3.7](https://github.com/kintone/mcp-server/compare/1.3.6...1.3.7) (2026-03-11)


### Bug Fixes

* **deps:** update dependency file-type to v21.3.1 [security] ([#339](https://github.com/kintone/mcp-server/issues/339)) ([4363cdc](https://github.com/kintone/mcp-server/commit/4363cdc381af9e7bb38a4f9e40e6f67960a0b767))

## [1.3.6](https://github.com/kintone/mcp-server/compare/1.3.5...1.3.6) (2026-02-25)


### Bug Fixes

* add reference table size of 1 and 3 ([#305](https://github.com/kintone/mcp-server/issues/305)) ([56dd36c](https://github.com/kintone/mcp-server/commit/56dd36ce16b90b1e710c84b36fb117e927c16a3d))
* **deps:** update dependency @kintone/rest-api-client to ^6.1.2 ([#310](https://github.com/kintone/mcp-server/issues/310)) ([e7f9050](https://github.com/kintone/mcp-server/commit/e7f905031573073a767bf83c2efd5953e6d117ac))

## [1.3.5](https://github.com/kintone/mcp-server/compare/1.3.4...1.3.5) (2026-02-16)


### Bug Fixes

* **deps:** update dependency @modelcontextprotocol/sdk to ^1.26.0 ([#302](https://github.com/kintone/mcp-server/issues/302)) ([e9823d8](https://github.com/kintone/mcp-server/commit/e9823d8e1af547218cd51ceb629f62c02c096c68))

## [1.3.4](https://github.com/kintone/mcp-server/compare/1.3.3...1.3.4) (2026-02-16)


### Bug Fixes

* **deps:** update dependency @modelcontextprotocol/sdk to v1.26.0 [security] ([#287](https://github.com/kintone/mcp-server/issues/287)) ([36bbfdf](https://github.com/kintone/mcp-server/commit/36bbfdffa17819534f692415a4bda07d03e311e6))

## [1.3.3](https://github.com/kintone/mcp-server/compare/1.3.2...1.3.3) (2026-01-26)


### Bug Fixes

* **deps:** update dependency @modelcontextprotocol/sdk to ^1.25.3 ([#267](https://github.com/kintone/mcp-server/issues/267)) ([1b6295c](https://github.com/kintone/mcp-server/commit/1b6295c13f4d9f7e60db09a283647e3e6a500cc8))

## [1.3.2](https://github.com/kintone/mcp-server/compare/1.3.1...1.3.2) (2026-01-18)


### Bug Fixes

* **deps:** update dependency @kintone/rest-api-client to ^6.1.1 ([#263](https://github.com/kintone/mcp-server/issues/263)) ([0773bbd](https://github.com/kintone/mcp-server/commit/0773bbd73772a41b06ff380784ef3905d61539a1))
* **deps:** update dependency @modelcontextprotocol/sdk to ^1.25.2 ([#251](https://github.com/kintone/mcp-server/issues/251)) ([b6905c2](https://github.com/kintone/mcp-server/commit/b6905c2795883e5741d51b8369cd04b546c40aaf))
* **deps:** update dependency @modelcontextprotocol/sdk to v1.25.2 [security] ([#249](https://github.com/kintone/mcp-server/issues/249)) ([0a9f410](https://github.com/kintone/mcp-server/commit/0a9f4105cbbbb9e20f4ab86da31320b69bc6a795))
* **deps:** update dependency file-type to ^21.2.0 ([#234](https://github.com/kintone/mcp-server/issues/234)) ([e4b5560](https://github.com/kintone/mcp-server/commit/e4b5560b7e3967adef229e181e5ee79133cf7870))
* **deps:** update dependency file-type to ^21.3.0 ([#247](https://github.com/kintone/mcp-server/issues/247)) ([ed5a35b](https://github.com/kintone/mcp-server/commit/ed5a35bad7ce74090c0949e84a01f69ade74581b))

## [1.3.1](https://github.com/kintone/mcp-server/compare/1.3.0...1.3.1) (2025-12-23)


### Bug Fixes

* **deps:** update dependency @modelcontextprotocol/sdk to ^1.25.1 ([#226](https://github.com/kintone/mcp-server/issues/226)) ([20e58b8](https://github.com/kintone/mcp-server/commit/20e58b8d141b9a5dae9a078fbb079a50d31c50a8))

## [1.3.0](https://github.com/kintone/mcp-server/compare/1.2.3...1.3.0) (2025-12-17)


### Features

* add field type descriptions to filtersSchema operators ([#214](https://github.com/kintone/mcp-server/issues/214)) ([c64119e](https://github.com/kintone/mcp-server/commit/c64119e800b4bb490ef90759db8f441cc9e8397f))


### Bug Fixes

* **deps:** update dependency @kintone/rest-api-client to v6 ([#167](https://github.com/kintone/mcp-server/issues/167)) ([e183dd2](https://github.com/kintone/mcp-server/commit/e183dd24f90f00b8749db5aff30c3b26724ba8dc))
* **deps:** update dependency @modelcontextprotocol/sdk to ^1.24.3 ([#217](https://github.com/kintone/mcp-server/issues/217)) ([d937a27](https://github.com/kintone/mcp-server/commit/d937a27f973b01a98e80b4c7cc96d3785a07d422))
* **deps:** update dependency @modelcontextprotocol/sdk to v1.24.0 [security] ([#208](https://github.com/kintone/mcp-server/issues/208)) ([ba8f027](https://github.com/kintone/mcp-server/commit/ba8f02783532e243d72205a015e5db15489afe28))
* **deps:** update dependency file-type to ^21.1.1 ([#197](https://github.com/kintone/mcp-server/issues/197)) ([fd1e275](https://github.com/kintone/mcp-server/commit/fd1e2752b91c8edd58c4a7abbd1266fe265be5b9))

## [1.2.3](https://github.com/kintone/mcp-server/compare/1.2.2...1.2.3) (2025-11-19)


### Bug Fixes

* add Privacy Policy Reference ([#181](https://github.com/kintone/mcp-server/issues/181)) ([eba3b6d](https://github.com/kintone/mcp-server/commit/eba3b6d2837a7ddcf7851e680b73e100d9ad504a))
* add troubleshooting ([#182](https://github.com/kintone/mcp-server/issues/182)) ([2a89bfe](https://github.com/kintone/mcp-server/commit/2a89bfe82f6d9defab7d4a003ed0d32d2f3c3435))

## [1.2.2](https://github.com/kintone/mcp-server/compare/1.2.1...1.2.2) (2025-10-31)


### Bug Fixes

* migrate DXT to MCPB ([#168](https://github.com/kintone/mcp-server/issues/168)) ([08541ae](https://github.com/kintone/mcp-server/commit/08541aec7940f99e2b6feeff699ba73efdc6c067))

## [1.2.1](https://github.com/kintone/mcp-server/compare/1.2.0...1.2.1) (2025-10-18)


### Bug Fixes

* **deps:** update dependency @kintone/rest-api-client to ^5.7.5 ([#143](https://github.com/kintone/mcp-server/issues/143)) ([57d88b8](https://github.com/kintone/mcp-server/commit/57d88b890a9e939ad8e8583a02700a5d07697c7c))

## [1.2.0](https://github.com/kintone/mcp-server/compare/1.1.0...1.2.0) (2025-10-01)


### Features

* add app management tools ([#113](https://github.com/kintone/mcp-server/issues/113)) ([453bd50](https://github.com/kintone/mcp-server/commit/453bd50fc9080ee452dfeaf2524bd0374bd70d74))
* add update-form tools ([#115](https://github.com/kintone/mcp-server/issues/115)) ([c98b0cb](https://github.com/kintone/mcp-server/commit/c98b0cb3a7356cef2ee4314f76a3b8cde00b3ae3))

## [1.1.0](https://github.com/kintone/mcp-server/compare/1.0.0...1.1.0) (2025-09-18)


### Features

* add the tool for downloading file ([#80](https://github.com/kintone/mcp-server/issues/80)) ([6cead9e](https://github.com/kintone/mcp-server/commit/6cead9ed1891a4ce0aa26978a52dd7df27e195ff))
* add tools for get app settings ([#114](https://github.com/kintone/mcp-server/issues/114)) ([470e755](https://github.com/kintone/mcp-server/commit/470e75555cfeef9fbf582aab504e24528c3f94cd))
* supports preview ([#112](https://github.com/kintone/mcp-server/issues/112)) ([3bb032e](https://github.com/kintone/mcp-server/commit/3bb032e00bd0532cac832dbdd9fc6aec1e7255d8))


### Bug Fixes

* **deps:** update dependency @modelcontextprotocol/sdk to ^1.17.5 ([#100](https://github.com/kintone/mcp-server/issues/100)) ([ad8ce6e](https://github.com/kintone/mcp-server/commit/ad8ce6e2557c4ccbf10f2d0895ceaebbde3d5083))

## [1.0.0](https://github.com/kintone/mcp-server/compare/0.1.0...1.0.0) (2025-08-27)


### Miscellaneous Chores

* enable npm package publishing ([#88](https://github.com/kintone/mcp-server/issues/88)) ([198b33d](https://github.com/kintone/mcp-server/commit/198b33db58179675c89a87e37f10129d826507f9))

## [0.1.0](https://github.com/kintone/mcp-server/compare/0.0.1...0.1.0) (2025-08-26)


### Features

* add a tool for adding records ([#33](https://github.com/kintone/mcp-server/issues/33)) ([9dee862](https://github.com/kintone/mcp-server/commit/9dee862c14e0ffe2bca101aa9b63e75483ef3c63))
* add a tool for updating records ([#35](https://github.com/kintone/mcp-server/issues/35)) ([2c18195](https://github.com/kintone/mcp-server/commit/2c18195781c4990c5bb5162cb3c847bfee8271c1))
* add revision field to tool args ([#70](https://github.com/kintone/mcp-server/issues/70)) ([5a1add4](https://github.com/kintone/mcp-server/commit/5a1add47cc0c12f7127c5620e8dc093d58bec63e))
* add update-statuses tool for bulk status updates ([#48](https://github.com/kintone/mcp-server/issues/48)) ([700cc79](https://github.com/kintone/mcp-server/commit/700cc79b7ab5e00dd854a2430ec75eda59499c06))
* Implementation of delete-records tool ([#29](https://github.com/kintone/mcp-server/issues/29)) ([c10591e](https://github.com/kintone/mcp-server/commit/c10591eec445f6e8df33950ea05939dc8ffb5029))
* support app token auth ([#72](https://github.com/kintone/mcp-server/issues/72)) ([90c8474](https://github.com/kintone/mcp-server/commit/90c8474fbf8da983bc5c944825b2b23d398b086f))
* support basic auth ([#59](https://github.com/kintone/mcp-server/issues/59)) ([4b437be](https://github.com/kintone/mcp-server/commit/4b437be3d5d711dd39165d6e81e8b8b905518d0e))
* support command-line args ([#79](https://github.com/kintone/mcp-server/issues/79)) ([46d46b6](https://github.com/kintone/mcp-server/commit/46d46b6a48c2249d3b0efe41aaf8706fee86fccc))
* Support https proxy ([#53](https://github.com/kintone/mcp-server/issues/53)) ([f5cf1fa](https://github.com/kintone/mcp-server/commit/f5cf1fae9ccdad1c282e3c77cf3dfeab9bc3e8a9))
* Support secure access ([#55](https://github.com/kintone/mcp-server/issues/55)) ([3db025c](https://github.com/kintone/mcp-server/commit/3db025cc11c315b4baae03721efdaab7d04725f3))
* Unify union-type ids to strings only ([#73](https://github.com/kintone/mcp-server/issues/73)) ([ed6cb66](https://github.com/kintone/mcp-server/commit/ed6cb66374542b2caa8f51c7e75bc603a2727034))


### Bug Fixes

* add icon to dxt file ([#50](https://github.com/kintone/mcp-server/issues/50)) ([e9463db](https://github.com/kintone/mcp-server/commit/e9463dbc838b0015a7f27a9b86c4bdd43a76791d))
* add notice files ([#44](https://github.com/kintone/mcp-server/issues/44)) ([b18ba25](https://github.com/kintone/mcp-server/commit/b18ba25dafa7e6fabf8a5fc5f125011559d46886))
* add some additional fields to dxt manifest ([#51](https://github.com/kintone/mcp-server/issues/51)) ([48a49da](https://github.com/kintone/mcp-server/commit/48a49da0aedd2af3a97839987a29a006c8854ce9))
* call index.js in entrypoint at dockerfile ([#89](https://github.com/kintone/mcp-server/issues/89)) ([c129e1c](https://github.com/kintone/mcp-server/commit/c129e1ca6531e8d4c54da89eb7438bc431491b16))
* chore update for release ([#84](https://github.com/kintone/mcp-server/issues/84)) ([30bc7ec](https://github.com/kintone/mcp-server/commit/30bc7eca5d4aeecc636cf6cd4cce4c21cfae311e))
* **deps:** update dependency @modelcontextprotocol/sdk to ^1.17.2 ([#25](https://github.com/kintone/mcp-server/issues/25)) ([637f722](https://github.com/kintone/mcp-server/commit/637f722adf630f8898ece820fb6579b4c1d139d7))
* **deps:** update dependency @modelcontextprotocol/sdk to ^1.17.3 ([#63](https://github.com/kintone/mcp-server/issues/63)) ([4850ef2](https://github.com/kintone/mcp-server/commit/4850ef2dc3e98fdfc9b723886454a990b94fe079))
* **deps:** update dependency @modelcontextprotocol/sdk to ^1.17.4 ([#81](https://github.com/kintone/mcp-server/issues/81)) ([29763b0](https://github.com/kintone/mcp-server/commit/29763b05c8538aa980f9e9db0f4c42f1c74a7e28))
* **deps:** update dependency zod to ^3.25.76 ([#21](https://github.com/kintone/mcp-server/issues/21)) ([506e106](https://github.com/kintone/mcp-server/commit/506e106271e71a509c3465df933abab1a9c7c80a))
* set user agent ([#71](https://github.com/kintone/mcp-server/issues/71)) ([d330166](https://github.com/kintone/mcp-server/commit/d330166e44f09c7d586671b83646894f5fd6f6a0))

## 0.0.1 (2025-08-06)


### Features

* add a tool for getting records ([#24](https://github.com/kintone/mcp-server/issues/24)) ([7533f5f](https://github.com/kintone/mcp-server/commit/7533f5fbcb49c797ca0bbaa29f002cc64b1b4b2e))
* Implementation of get process management settings tool ([#30](https://github.com/kintone/mcp-server/issues/30)) ([c91d736](https://github.com/kintone/mcp-server/commit/c91d736b6c70b59b2046d35ed6eaf22afb55f0f3))
* mcp-serverの実装サンプル ([#12](https://github.com/kintone/mcp-server/issues/12)) ([3d65062](https://github.com/kintone/mcp-server/commit/3d650624e6e7234f591a021d10c2fe5b5edacab4))
* フィールド取得のツールを作成する ([#16](https://github.com/kintone/mcp-server/issues/16)) ([371b47d](https://github.com/kintone/mcp-server/commit/371b47da21b4319f4fc02a1a0af41cef5e31954b))

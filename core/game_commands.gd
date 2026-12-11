class_name GameCommands
extends RefCounted
## Single UI command boundary. Existing tested rule modules remain authoritative.
var runtime: GameRuntime
func _init(value: GameRuntime) -> void:
	runtime = value
func result(ok: bool, text := "") -> Dictionary:
	return {"ok": ok, "txt": text if not text.is_empty() else ("操作完成" if ok else "条件不足，操作未执行")}
func run(id: String, p: Dictionary = {}) -> Dictionary:
	var s := runtime.state
	var a := runtime.actions
	var w := runtime.world
	var out: Variant
	match id:
		"diplomacy": return diplomacy(p["kind"],int(p["f"]),p.get("compensate",false))
		"ai_deal":
			if runtime.ai == null or not p.get("deal") is Dictionary:
				return result(false,"交易不可用")
			var deal_out: Dictionary = runtime.ai.deal_exec(str(p.get("target","")), p["deal"])
			if deal_out.has("err"): return result(false, str(deal_out["err"]))
			return result(true, str(deal_out.get("txt","交易完成")))
		"sect_event": return resolve_sect_event(int(p["uid"]),p["mode"])
		"orb":
			var found:Dictionary={}
			for orb in runtime.sim.orb_payloads:
				if int(orb["uid"])==int(p["uid"]):found=orb
			if found.is_empty():return result(false,"灵光已消散")
			runtime.sim.orb_payloads.erase(found)
			s["_orbs"]=maxi(0,int(s["_orbs"])-1)
			var amount:=12+4*int(s["level"])
			s["res"]["qi"]=minf(runtime.sim.qi_cap(),s["res"]["qi"]+amount)
			s["stats"]["orb"]=s["stats"].get("orb",0)+1
			var bonus:=runtime.sim.rnd()<0.3
			if bonus:s["res"]["pill"]+=1
			return result(true,"拾得灵光：灵气 +%d%s" % [amount,"、灵丹 +1" if bonus else ""])
		"ascend":
			if s["ascended"] or a.count_building("gate")==0 or s["rep"]<5000 or s["res"]["pill"]<300:return result(false,"需飞升台、声望5000、灵丹300")
			s["res"]["pill"]-=300;s["ascended"]=true
			return result(true,"举宗飞升，全宗产出永久 +50%")
		"recruit": out = a.recruit()
		"promote": out = a.promote(int(p["index"]))
		"lord": return result(a.assign_lord(int(p["index"]), int(p["island"])))
		"place": return result(not a.place(p["kind"], int(p["x"]), int(p["z"]), int(p.get("rot", 0))).is_empty())
		"demolish": return result(a.demolish(int(p["id"])))
		"upgrade":
			var text := a.upgrade_building(int(p["id"]))
			return result(text.is_empty(), "建筑已升级" if text.is_empty() else text)
		"level":
			var text := a.upgrade_sect()
			return result(text.is_empty(), "宗门已升阶" if text.is_empty() else text)
		"explore": return result(a.explore(p["indices"]))
		"competition": return result(a.competition())
		"commission": return result(a.complete_commission(int(p["index"])))
		"world_act": return w.act(p["name"], p.get("params", {}), "player")
		"dispatch": out = w.dispatch(p["kind"], int(p["r"]), p.get("options", {}))
		"recall": return result(w.recall(int(p["id"])))
		"event": return w.resolve_event(int(p["uid"]), int(p["choice"]))
		"bid": out = w.auction_bid()
		"auction_close": out = w.auction_close()
		"siege": return w.siege(int(p["r"]))
		"black": out = w.black_buy(int(p["r"]), int(p["index"]))
		"contract":
			w.sign_contract(p["offer"])
			return result(true, "契约已签订")
		"break_contract":
			for contract in w.W["contracts"].duplicate():
				if int(contract["id"]) == int(p["id"]): w.break_contract(contract, "主动解约")
			return result(true, "契约已解除")
		"exp_start": return w.exp_start(p["seeds"])
		"exp_choose": return w.exp_choose(p["mode"])
		"protect": w.ensure()["protect"] = bool(p["value"])
		"hard": w.ensure()["hard"] = bool(p["value"])
		"trade":
			var good: String = p["good"]
			var qty: int = int(p["qty"])
			if qty <= 0 or not w.defs["GOODS"].has(good): return result(false, "货物或数量无效")
			var sell: bool = p["sell"]
			var value := w.quote(4, good, qty, sell)
			if (sell and w.have(good) < qty) or (not sell and s["res"]["stone"] < value): return result(false, "资源不足")
			w.trade(4, good, qty, sell)
			w.add_good(good, -qty if sell else qty)
			s["res"]["stone"] += value if sell else -value
			return result(true, ("卖出" if sell else "买入") + str(qty) + "，灵石 " + str(value))
		"island":
			var i := int(p["index"])
			if i < 1 or i > 4: return result(false)
			var cost: int = [0, 600, 1500, 3500, 8000][i]
			var rep: int = [0, 150, 600, 1600, 3500][i]
			if s["owned"][i] or s["res"]["stone"] < cost or s["rep"] < rep: return result(false, "需声望 %d、灵石 %d，且未购入此峰" % [rep, cost])
			s["res"]["stone"] -= cost
			s["owned"][i] = true
		"recipe":
			if not int(p["index"]) in [0, 1, 2]: return result(false)
			s["recipe"] = int(p["index"])
		"edict":
			if not p["mode"] in ["growth", "insight", "ward"]: return result(false)
			s["edict"]["mode"] = p["mode"]
		"pulse":
			if s["edict"]["charge"] < 100: return result(false, "灵机尚未圆满")
			s["edict"].merge({"charge": 0, "buff": s["edict"]["mode"], "buffT": 30, "pulses": s["edict"]["pulses"] + 1}, true)
		"speed":
			if not int(p["value"]) in [1, 2, 4]: return result(false)
			s["speed"] = int(p["value"])
		"pause": runtime.running = not runtime.running
		"save":
			var saved := runtime.save_game()
			return result(saved, "保存成功" if saved else "保存失败，请检查存储空间")
		"import":
			var imported := runtime.import_game(p["text"])
			return result(imported, "已载入存档" if imported else "存档格式或版本无效，当前进度未替换")
		_: return result(false, "未知操作：" + id)
	if out is Dictionary:
		if out.has("err"): return result(false, str(out["err"]))
		if out.has("ok") and not out["ok"]: return result(false, str(out.get("reason", "条件不足")))
		return result(true, str(out.get("txt", "操作完成")))
	return result(true)

func sect_event_choices(event: Dictionary) -> Array:
	var a:=runtime.actions
	var n:int=event.get("n",runtime.state["disciples"].size())
	match event["id"]:
		"ausp":return [{"label":"收下灵石（+%d）" % event["gold"],"mode":"accept"}]
		"beast":
			var choices:=[{"label":"弟子迎战（损失 %d 灵石、%d 灵木）" % [n*12,n*6],"mode":"fight"}]
			if a.count_building("beast")>0:choices.push_front({"label":"灵兽园出战（无损，声望 +%d、灵丹 +2）" % [15+5*a.count_building("beast")],"mode":"garden"})
			if a.count_building("lingguan")>0:choices.push_front({"label":"请灵官显圣（无损，声望 +12）","mode":"guardian"})
			if a.count_building("pillar")>0:choices.push_front({"label":"启动护山大阵（无损，声望 +10）","mode":"array"})
			if runtime.state["res"]["pill"]>=3:choices.append({"label":"投喂灵丹（-3 灵丹，声望 +5）","mode":"feed"})
			return choices
		"wander":
			# v29：散修可收入门下（放在第 2 项；第 1 项与 three.js 原版一致，对照测试取第 1 项）
			var w:=wanderer_of(event)
			var cap_ok:bool=runtime.state["disciples"].size()<runtime.actions.capacity()
			return [{"label":"赠 50 灵石结缘（声望 +25）","mode":"gift"},{"label":("收入门下（%s · %s期）" % [w["name"],["练气","筑基","金丹"][int(w["realm"])]]) if cap_ok else "收入门下（弟子已满）","mode":"recruit"},{"label":"婉拒","mode":"decline"}]
		"realm":return [{"label":"派弟子探索（获得 2～6 灵丹）","mode":"explore"},{"label":"稳妥为上，不去","mode":"decline"}]
		"merchant":return [{"label":"100 灵石买 70 灵木","mode":"buy"},{"label":"40 灵木换 90 灵石","mode":"sell"},{"label":"离开","mode":"decline"}]
	return []
func resolve_sect_event(uid:int,mode:String)->Dictionary:
	var events:Array=runtime.sim.event_payloads
	var event:Dictionary={}
	for e in events:
		if e["uid"]==uid:event=e
	if event.is_empty():return result(false,"事件已结束")
	var valid:=false
	for c in sect_event_choices(event):
		if c["mode"]==mode:valid=true
	if not valid:return result(false,"此选项当前不可用")
	var s:=runtime.state
	var n:int=event.get("n",s["disciples"].size())
	match event["id"]+":"+mode:
		"ausp:accept":s["res"]["stone"]+=event["gold"]
		"beast:fight":s["res"]["stone"]=maxf(0,s["res"]["stone"]-n*12);s["res"]["wood"]=maxf(0,s["res"]["wood"]-n*6)
		"beast:garden":s["rep"]+=15+5*runtime.actions.count_building("beast");s["res"]["pill"]+=2
		"beast:guardian":s["rep"]+=12
		"beast:array":s["rep"]+=10
		"beast:feed":s["res"]["pill"]-=3;s["rep"]+=5
		"wander:gift":
			if s["res"]["stone"]<50:return result(false,"灵石不足")
			s["res"]["stone"]-=50;s["rep"]+=25
		"wander:recruit":
			if s["disciples"].size()>=runtime.actions.capacity():return result(false,"弟子已满，请建弟子舍或升级宗门")
			var w:=wanderer_of(event)
			var d:=SaveData.make_disciple(float(w["seed"]))
			d["realm"]=int(w["realm"]);d["rank"]=0
			s["disciples"].append(d)
			events.erase(event)
			return result(true,"散修「%s」拜入山门" % d["name"])
		"realm:explore":s["res"]["pill"]+=2+int(runtime.sim.rnd()*5)
		"merchant:buy":
			if s["res"]["stone"]<100:return result(false,"灵石不足")
			s["res"]["stone"]-=100;s["res"]["wood"]+=70
		"merchant:sell":
			if s["res"]["wood"]<40:return result(false,"灵木不足")
			s["res"]["wood"]-=40;s["res"]["stone"]+=90
	events.erase(event)
	return result(true,"因果已了结")

func diplomacy(kind:String,f:int,compensate:=false)->Dictionary:
	var w:=runtime.world
	var s:=runtime.state
	if f<0 or f>=w.W["fac"].size():return result(false,"势力不存在")
	var faction:Dictionary=w.W["fac"][f]
	if not faction["alive"]:return result(false,"该势力已覆灭")
	var definition:Dictionary=w.defs["FAC"][f]
	var war:=w.war_of("P",f)
	var power:=w.player_power()
	var relation:=w.relation(f,"P")
	match kind:
		"gift":
			if not war.is_empty():return result(false,"交战中无法赠礼")
			var cost:=150+50*int(s["level"])
			if s["res"]["stone"]<cost:return result(false,"灵石不足")
			s["res"]["stone"]-=cost
			var delta:=w.model.ri(6,10)+(5 if definition["trait"]=="tan" else 0)
			w.act("faction.relation",{"a":f,"b":"P","delta":delta},"player")
			return result(true,w.fname(f)+"收下厚礼，好感 +"+str(delta))
		"ally":
			if not war.is_empty() or relation<50 or not w.treaty("ally","P",f).is_empty():return result(false,"结盟需好感≥50，且未交战、未结盟")
			var probability:=clampf((relation-40)/40.0+power/faction["pow"]*0.3,0.1,0.95)
			if w.model.rnd()<probability:return w.act("faction.ally",{"a":"P","b":f},"player")
			w.act("faction.relation",{"a":f,"b":"P","delta":-2},"player")
			return result(true,w.fname(f)+"婉拒结盟：时机未到（好感 -2）")
		"war":
			var r:=w.act("faction.declare_war",{"a":"P","b":f},"player")
			if r["ok"] and definition["camp"] in ["zheng","fan","shang"] and w.relation(f,"P")>-50:w.act("player.karma",{"delta":-6},"player")
			return r
		"peace":
			if war.is_empty():return result(false,"当前未交战")
			var accepted:bool=w.pscore(war)>=2 or faction["weary"]>4 or power>faction["pow"]*0.9
			if not accepted:
				if not compensate:return {"ok":false,"txt":"对方要求赔偿400灵石才肯停战","compensation":true}
				if s["res"]["stone"]<400:return result(false,"灵石不足")
				s["res"]["stone"]-=400
			return w.act("faction.make_peace",{"a":"P","b":f,"days":10},"player")
		"demand":
			if power<faction["pow"]*1.5:return result(false,"需战力至少为对方1.5倍")
			if w.model.rnd()<0.75:
				w.act("faction.tribute",{"from":f,"to":"P","amt":maxf(30,WorldState.jround(faction["wealth"]*0.05)),"days":15},"player")
				w.act("faction.relation",{"a":f,"b":"P","delta":-15},"player")
				return result(true,w.fname(f)+"答应朝贡15日")
			w.act("faction.relation",{"a":f,"b":"P","delta":-10},"player")
			return result(true,w.fname(f)+"拒绝朝贡，好感 -10")
		"offer":
			w.act("faction.tribute",{"from":"P","to":f,"amt":80,"days":12},"player")
			w.act("faction.relation",{"a":f,"b":"P","delta":18},"player")
			if not war.is_empty():w.act("faction.make_peace",{"a":"P","b":f,"days":12},"player")
			return result(true,"已称臣纳贡：每3日80灵石，好感 +18")
		"duel":
			if not war.is_empty():return result(false,"交战中无法邀约大比")
			if s["res"]["stone"]<100:return result(false,"灵石不足")
			s["res"]["stone"]-=100
			var c:=w.pc(faction["pow"]*0.3)
			w.act("player.res",{"res":"rep","amt":100 if c["ok"] else 15},"player")
			w.act("faction.relation",{"a":f,"b":"P","delta":5 if c["ok"] else 3},"player")
			if c["ok"]:w.chron("🏆 浮空仙门与"+w.fname(f)+"切磋论道，技高一筹。","ev")
			return result(true,"大比获胜，声望 +100" if c["ok"] else "惜败，声望 +15")
	return result(false,"未知外交操作")


## v29：游方散修的身份由事件编号决定（坐标哈希），不消耗游戏随机数，前后多次查看结果一致
func wanderer_of(event: Dictionary) -> Dictionary:
	var u := float(int(event.get("uid", 0)))
	var h1 := fposmod(sin(u * 12.9898 + 4.1) * 43758.5453, 1.0)
	var h2 := fposmod(sin(u * 78.233 + 1.7) * 24634.6345, 1.0)
	var lvl := int(runtime.state["level"])
	var realm := 0
	if h2 < 0.3 + lvl * 0.1:
		realm = mini(2, 1 + int(h2 * 10.0) % maxi(1, lvl))
	var seed := 0.05 + h1 * 9.9
	return {"seed": seed, "realm": realm, "name": SaveData.make_disciple(seed)["name"]}

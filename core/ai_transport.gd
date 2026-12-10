class_name AiTransport
extends Node
signal chunk(id:int,text:String)
signal completed(id:int,status:int,body:String,error:String)
var native:Object
var next_id:=1
var active:Dictionary={}
# Desktop fallback holds a key in memory only. Never serialize this object.
var _memory_key:=""
var _memory_host:=""
func _ready()->void:
	if Engine.has_singleton("FukongAI"):
		native=Engine.get_singleton("FukongAI")
		native.http_chunk.connect(func(id,text):chunk.emit(id,text))
		native.http_done.connect(_native_done)
static func url_host(url:String)->String:
	var re:=RegEx.new()
	re.compile("^https?://([^/@?#:]+)(?::[0-9]+)?(?:/[^#]*)?$")
	var found:=re.search(url)
	return found.get_string(1).to_lower() if found else ""
func url_check(url:String)->String:
	var host:=url_host(url)
	if host.is_empty():return "地址格式不正确"
	if url.begins_with("https://"):return ""
	if host=="localhost" or host.ends_with(".local"):return ""
	var parts:PackedStringArray=host.split(".")
	if parts.size()==4:
		for part in parts:
			if not part.is_valid_int() or int(part)<0 or int(part)>255:return "地址格式不正确"
		var x:=int(parts[0]);var y:=int(parts[1])
		if x==127 or x==10 or (x==192 and y==168) or (x==172 and y>=16 and y<=31):return ""
	return "公网地址必须使用 HTTPS"
func key_set(key:String,url:String)->String:
	var bad:=url_check(url)
	if not bad.is_empty():return "error:"+bad
	if key.strip_edges().is_empty() or key.length()>400:return "error:Key 为空或过长"
	if native:return native.keySet(key,url)
	_memory_key=key.strip_edges();_memory_host=url_host(url)
	return "memory"
func key_info()->Dictionary:
	if native:
		var info:Variant=JSON.parse_string(native.keyInfo())
		return info if info is Dictionary else {"has":false,"secure":false}
	return {"has":not _memory_key.is_empty(),"mask":"****" if not _memory_key.is_empty() else "","host":_memory_host,"secure":false}
func key_clear()->void:
	for id in active.keys():cancel(id)
	if native:native.keyClear()
	_memory_key="";_memory_host=""
func request(url:String,body:Dictionary,timeout_ms:=30000)->int:
	var id:=next_id;next_id+=1
	var bad:=url_check(url)
	if not bad.is_empty():
		_reject.call_deferred(id,-4,bad);return id
	var host:=url_host(url)
	var info:=key_info()
	if not info.get("has",false) or info.get("host","")!=host:
		_reject.call_deferred(id,-4,"请为当前服务商设置 Key");return id
	active[id]=true
	if native:
		native.postStream(id,url,JSON.stringify({"Authorization":"Bearer {{KEY}}"}),JSON.stringify(body),timeout_ms)
	else:
		var http:=HTTPRequest.new()
		http.max_redirects=0;http.body_size_limit=512*1024;http.timeout=clampf(timeout_ms/1000.0,3,120)
		add_child(http);active[id]=http
		http.request_completed.connect(func(result,status,_headers,data):
			if not active.has(id):return
			active.erase(id);http.queue_free()
			completed.emit(id,status if result==HTTPRequest.RESULT_SUCCESS else -1,data.get_string_from_utf8() if result==HTTPRequest.RESULT_SUCCESS and status>=200 and status<300 else "","" if result==HTTPRequest.RESULT_SUCCESS and status>=200 and status<300 else "请求失败"))
		var error:=http.request(url,["Authorization: Bearer "+_memory_key,"Content-Type: application/json"],HTTPClient.METHOD_POST,JSON.stringify(body))
		if error!=OK:
			active.erase(id);http.queue_free();_reject.call_deferred(id,-1,"请求无法启动")
	return id
func _reject(id:int,status:int,error:String)->void:completed.emit(id,status,"",error)
func _native_done(id:int,status:int,body:String,error:String)->void:
	if not active.has(id):return
	active.erase(id);completed.emit(id,status,body,error)
func cancel(id:int)->void:
	if not active.has(id):return
	if native:native.cancel(id)
	else:
		var http:HTTPRequest=active[id]
		active.erase(id);http.cancel_request();http.queue_free();completed.emit(id,-3,"","已取消")
func _exit_tree()->void:
	for id in active.keys():cancel(id)

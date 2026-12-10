class_name AiSse
extends RefCounted
var buffer:=""
var text:=""
var finished:=false
var usage:Dictionary={"in":0,"out":0}
var events:=0
func feed(chunk:String)->String:
	buffer+=chunk
	while "\n" in buffer:
		var at:=buffer.find("\n")
		var line:=buffer.left(at).trim_suffix("\r")
		buffer=buffer.substr(at+1)
		_line(line)
	return text
func finish()->String:
	if not buffer.is_empty():_line(buffer.trim_suffix("\r"));buffer=""
	return text
func _line(line:String)->void:
	if finished or not line.begins_with("data:"):return
	var data:=line.substr(5).strip_edges()
	if data=="[DONE]":finished=true;return
	var parser:=JSON.new()
	if parser.parse(data)!=OK:return
	var obj:Variant=parser.data
	if not obj is Dictionary:return
	events+=1
	if obj.get("usage") is Dictionary:
		usage["in"]=int(obj.usage.get("prompt_tokens",usage["in"]))
		usage["out"]=int(obj.usage.get("completion_tokens",usage["out"]))
	var choices:Variant=obj.get("choices",[])
	if choices is Array and not choices.is_empty() and choices[0] is Dictionary:
		var delta:Variant=choices[0].get("delta",{})
		if delta is Dictionary and delta.get("content") is String:text+=delta.content
static func parse_object(source:String)->Variant:
	var re:=RegEx.new()
	re.compile("(?is)<think>.*?</think>")
	var clean:=re.sub(source,"",true).strip_edges()
	var parser:=JSON.new()
	var value:Variant=parser.data if parser.parse(clean)==OK else null
	if value is Dictionary:return value
	var start:=clean.find("{");var end:=clean.rfind("}")
	if start>=0 and end>start:
		value=parser.data if parser.parse(clean.substr(start,end-start+1))==OK else null
		if value is Dictionary:return value
	return null

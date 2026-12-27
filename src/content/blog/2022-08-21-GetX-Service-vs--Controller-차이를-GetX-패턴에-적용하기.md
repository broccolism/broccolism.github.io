---
title: "[GetX] Service vs.  Controller 차이를 GetX 패턴에 적용하기"
description: "문득 궁금해졌다. 공식 문서에 보면 서비스와 컨트롤러의 차이점에 대해 크게 눈에 띄게 설명해놓은 부분이 없다."
pubDate: 2022-08-21
updatedDate: 2026-12-18
category: "개발"
tags: ["Controller","flutter","getx","repository","service"]
thumbnail: "/images/velog/34913cfef77c.png"
originalUrl: "https://velog.io/@broccolism/GetX-Service-vs.-Controller-%EC%B0%A8%EC%9D%B4%EB%A5%BC-GetX-%ED%8C%A8%ED%84%B4%EC%97%90-%EC%A0%81%EC%9A%A9%ED%95%98%EA%B8%B0"
draft: false
---

> 참고 영상: YouTube [개발하는 남자 - [ Flutter / 플러터 ] GetxService 는 GetxController 와 뭐가 다를까? #7](https://www.youtube.com/watch?v=hPLmNBDEnEk)

문득 궁금해졌다. 공식 문서에 보면 서비스와 컨트롤러의 차이점에 대해 크게 눈에 띄게 설명해놓은 부분이 없다. 위 유투브 영상을 보면 실험을 통해 간단하게 차이점을 설명하고 있다.

- GetxController: 화면이랑 같이 죽는다.
- GetxService: 영원히 살아있다.

그래서 GetxService로 등록한건 아래 코드처럼 일부러 데이터를 날리지 않는 이상 앱 실행하는동안 계속 유지된다.

```dart
Get.reset();
```


## GetX 패턴에 적용하기
GetX 패턴은 [저번에도 다룬 적이 있다](https://velog.io/@broccolism/GetX-Pattern-%EC%9D%84-%EC%A0%81%EC%9A%A9%ED%95%9C-%ED%94%8C%EB%9F%AC%ED%84%B0-%ED%8F%B4%EB%8D%94-%EA%B5%AC%EC%A1%B0). GetX는 플러터 상태 관리 라이브러리 중 하나인데, 사용 방법이 간편해서 많은 사람들이 쓰고 있다. (어느날 구글링을 하면서 GetX 사용이 독이 될 수 있다는 글을 시작으로 달린 긴 논쟁을 본 적이 있지만, 간편하다는 사실에는 논란이 없었다.) GetX를 사용하면서 누군가 [개인적으로 프로젝트 구조를 정리한게 있는데](https://github.com/kauemurakami/getx_pattern), 이게 널리 널리 퍼져서 GetX Pattern 으로 자리잡았다.

### Repository는 `GetxService`, Controller는 `GetxController`
GetX 패턴에서 데이터의 흐름은 이렇게 흐른다: `(백엔드 서버) -> Api -> Repository -> Controller -> View`. 사용자가 화면에서 볼 데이터를 컨트롤러가 관리하는데, 이 컨트롤러에게 데이터를 wrapping해서 넘겨주는 역할을 repository가 한다. 모바일 환경에서 화면 하나는 여러번 생겼다가 사라질 수 있다. 하지만 데이터를 warpping해서 넘겨주는 기능은 앱이 실행되는 내내 살아있어야 한다.
앞서 말했듯이 `GetxService`는 일부러 지우지 않는 이상 앱 종료 전까지 쭉 남아있고, `GetxController`는 화면이 죽으면 같이 죽는다. (그렇게 안 할 수도 있지만 별도 옵션을 줘야 한다.)

- 결론: Repository는 `GetxService`, Controller는 `GetxController`를 사용하면 좋다.

아래는 예시 코드다.

```dart
// sample_repository.dart

abstract class AbstractSampleRepository {
  Future<SampleUserModel> getSampleUserProfile();
}

class SampleReopsitory extends GetxService implements AbstractSampleRepository {
  final SampleApi sampleApi;

  SampleReopsitory({required this.sampleApi});
  @override
  Future<SampleUserModel> getSampleUserProfile() async {
    try {
      Response res = await sampleApi.getSampleUserProfile();
      debugPrint(res.body.toString());
      return SampleUserModel.fromJson(res.body);
    } catch (e) {
      debugPrint("ERROR: $e");
      rethrow;
    }
  }
}
```
```dart
// sample_controller.dart
class SampleController extends GetxController {
  final SampleReopsitory sampleReopsitory;

  SampleController({required this.sampleReopsitory});

  final Rx<SampleUserModel?> _user = Rx<SampleUserModel?>(null);
  SampleUserModel? get user => _user.value;

  Future<void> getProfileAndIncreaseCount() async {
    await _getSampleUserProfile();
    _increaseCount();
  }

  Future<void> _getSampleUserProfile() async {
    _user.value = await sampleReopsitory.getSampleUserProfile();
  }
}

```

### 번외) Api는 `GetConnect`
GetX가 편리하다고 하는 여러가지 이유 중 하나로, http 통신에 대한 wrapper 클래스가 있다. `GetConnect` 클래스다. http 메소드를 다음과 같이 사용할 수 있다.
```dart
const sampleUrl = "http://ko.gravatar.com/beaua06344c126b.json";

class SampleApi extends GetConnect {
  Future<Response> getSampleUserProfile() async {
    return await get(sampleUrl);
  }
}
```

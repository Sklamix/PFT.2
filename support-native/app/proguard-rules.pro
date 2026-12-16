# kotlinx.serialization keeps its generated serializers on the companion objects.
-keepattributes *Annotation*, InnerClasses
-dontnote kotlinx.serialization.**
-keepclassmembers class com.pft.terminal.data.dto.** {
    *** Companion;
}
-keepclasseswithmembers class com.pft.terminal.data.dto.** {
    kotlinx.serialization.KSerializer serializer(...);
}
-keep,includedescriptorclasses class com.pft.terminal.**$$serializer { *; }

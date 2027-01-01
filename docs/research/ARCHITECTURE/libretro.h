#ifndef LIBRETRO_H__
#define LIBRETRO_H__

#include <stdint.h>
#include <stddef.h>
#include <stdbool.h>

#ifdef __cplusplus
extern "C" {
#endif

#define RETRO_API_VERSION 1

#define RETRO_DEVICE_TYPE_SHIFT         8
#define RETRO_DEVICE_MASK               ((1 << RETRO_DEVICE_TYPE_SHIFT) - 1)
#define RETRO_DEVICE_SUBCLASS(base, id) (((id + 1) << RETRO_DEVICE_TYPE_SHIFT) | base)

enum retro_device {
   RETRO_DEVICE_NONE         = 0,
   RETRO_DEVICE_JOYPAD       = 1,
   RETRO_DEVICE_MOUSE        = 2,
   RETRO_DEVICE_KEYBOARD     = 3,
   RETRO_DEVICE_LIGHTGUN     = 4,
   RETRO_DEVICE_ANALOG       = 5,
   RETRO_DEVICE_POINTER      = 6
};

enum retro_device_id_joypad {
   RETRO_DEVICE_ID_JOYPAD_B        = 0,
   RETRO_DEVICE_ID_JOYPAD_Y        = 1,
   RETRO_DEVICE_ID_JOYPAD_SELECT   = 2,
   RETRO_DEVICE_ID_JOYPAD_START    = 3,
   RETRO_DEVICE_ID_JOYPAD_UP       = 4,
   RETRO_DEVICE_ID_JOYPAD_DOWN     = 5,
   RETRO_DEVICE_ID_JOYPAD_LEFT     = 6,
   RETRO_DEVICE_ID_JOYPAD_RIGHT    = 7,
   RETRO_DEVICE_ID_JOYPAD_A        = 8,
   RETRO_DEVICE_ID_JOYPAD_X        = 9,
   RETRO_DEVICE_ID_JOYPAD_L        = 10,
   RETRO_DEVICE_ID_JOYPAD_R        = 11,
   RETRO_DEVICE_ID_JOYPAD_L2       = 12,
   RETRO_DEVICE_ID_JOYPAD_R2       = 13,
   RETRO_DEVICE_ID_JOYPAD_L3       = 14,
   RETRO_DEVICE_ID_JOYPAD_R3       = 15
};

enum retro_device_index_analog {
   RETRO_DEVICE_INDEX_ANALOG_LEFT   = 0,
   RETRO_DEVICE_INDEX_ANALOG_RIGHT  = 1,
   RETRO_DEVICE_INDEX_ANALOG_BUTTON = 2
};

enum retro_device_id_analog {
   RETRO_DEVICE_ID_ANALOG_X = 0,
   RETRO_DEVICE_ID_ANALOG_Y = 1
};

enum retro_pixel_format {
   RETRO_PIXEL_FORMAT_0RGB1555 = 0,
   RETRO_PIXEL_FORMAT_XRGB8888 = 1,
   RETRO_PIXEL_FORMAT_RGB565   = 2,
   RETRO_PIXEL_FORMAT_UNKNOWN  = INT32_MAX
};

enum retro_environment {
   RETRO_ENVIRONMENT_SET_ROTATION                   = 1,
   RETRO_ENVIRONMENT_GET_OVERSCAN                   = 2,
   RETRO_ENVIRONMENT_GET_CAN_DUPE                   = 3,
   RETRO_ENVIRONMENT_SET_MESSAGE                    = 6,
   RETRO_ENVIRONMENT_SHUTDOWN                       = 7,
   RETRO_ENVIRONMENT_SET_PERFORMANCE_LEVEL          = 8,
   RETRO_ENVIRONMENT_GET_SYSTEM_DIRECTORY           = 9,
   RETRO_ENVIRONMENT_SET_PIXEL_FORMAT               = 10,
   RETRO_ENVIRONMENT_SET_INPUT_DESCRIPTORS          = 11,
   RETRO_ENVIRONMENT_SET_KEYBOARD_CALLBACK          = 12,
   RETRO_ENVIRONMENT_SET_DISK_CONTROL_INTERFACE     = 13,
   RETRO_ENVIRONMENT_SET_HW_RENDER                  = 14,
   RETRO_ENVIRONMENT_GET_VARIABLE                   = 15,
   RETRO_ENVIRONMENT_SET_VARIABLES                  = 16,
   RETRO_ENVIRONMENT_GET_VARIABLE_UPDATE            = 17,
   RETRO_ENVIRONMENT_SET_SUPPORT_NO_GAME            = 18,
   RETRO_ENVIRONMENT_GET_LIBRETRO_PATH              = 19,
   RETRO_ENVIRONMENT_SET_FRAME_TIME_CALLBACK        = 21,
   RETRO_ENVIRONMENT_SET_AUDIO_CALLBACK             = 22,
   RETRO_ENVIRONMENT_GET_RUMBLE_INTERFACE           = 23,
   RETRO_ENVIRONMENT_GET_INPUT_DEVICE_CAPABILITIES  = 24,
   RETRO_ENVIRONMENT_GET_SENSOR_INTERFACE           = 25,
   RETRO_ENVIRONMENT_GET_LOG_INTERFACE              = 27,
   RETRO_ENVIRONMENT_GET_SAVE_DIRECTORY             = 31,
   RETRO_ENVIRONMENT_SET_GEOMETRY                   = 37,
   RETRO_ENVIRONMENT_GET_LANGUAGE                   = 39,
   RETRO_ENVIRONMENT_SET_SUPPORT_ACHIEVEMENTS       = 42,
   RETRO_ENVIRONMENT_SET_HW_RENDER_CONTEXT_NEGOTIATION_INTERFACE = 43,
   RETRO_ENVIRONMENT_SET_FASTFORWARDING_OVERRIDE    = 44,
   RETRO_ENVIRONMENT_GET_AUDIO_VIDEO_ENABLE         = 47,
   RETRO_ENVIRONMENT_GET_CORE_OPTIONS_VERSION       = 52,
   RETRO_ENVIRONMENT_SET_CORE_OPTIONS               = 53,
   RETRO_ENVIRONMENT_SET_CORE_OPTIONS_INTL          = 54,
   RETRO_ENVIRONMENT_SET_CORE_OPTIONS_DISPLAY       = 55,
   RETRO_ENVIRONMENT_GET_PREFERRED_HW_RENDER        = 56,
   RETRO_ENVIRONMENT_GET_DISK_CONTROL_INTERFACE_VERSION = 57,
   RETRO_ENVIRONMENT_SET_DISK_CONTROL_EXT_INTERFACE = 58,
   RETRO_ENVIRONMENT_GET_MESSAGE_INTERFACE_VERSION  = 59,
   RETRO_ENVIRONMENT_SET_MESSAGE_EXT                = 60,
   RETRO_ENVIRONMENT_GET_INPUT_MAX_USERS            = 61
};

enum retro_hw_context_type {
   RETRO_HW_CONTEXT_NONE             = 0,
   RETRO_HW_CONTEXT_OPENGL           = 1,
   RETRO_HW_CONTEXT_OPENGLES2         = 2,
   RETRO_HW_CONTEXT_OPENGL_CORE      = 3,
   RETRO_HW_CONTEXT_OPENGLES3         = 4,
   RETRO_HW_CONTEXT_OPENGLES_VERSION = 5,
   RETRO_HW_CONTEXT_VULKAN           = 6,
   RETRO_HW_CONTEXT_DUMMY            = INT32_MAX
};

typedef void (*retro_hw_video_context_reset_t)(void);
typedef void (*retro_hw_video_context_destroy_t)(void);
typedef uintptr_t (*retro_hw_get_current_framebuffer_t)(void);
typedef void (*retro_hw_get_proc_address_t)(void);

struct retro_hw_render_callback {
   enum retro_hw_context_type context_type;
   retro_hw_video_context_reset_t context_reset;
   retro_hw_get_current_framebuffer_t get_current_framebuffer;
   retro_hw_get_proc_address_t get_proc_address;
   bool depth;
   bool stencil;
   bool bottom_left_origin;
   unsigned version_major;
   unsigned version_minor;
   bool cache_context;
   retro_hw_video_context_destroy_t context_destroy;
   bool debug_context;
};

struct retro_system_info {
   const char *library_name;
   const char *library_version;
   const char *valid_extensions;
   bool need_fullpath;
   bool block_extract;
};

struct retro_game_geometry {
   unsigned base_width;
   unsigned base_height;
   unsigned max_width;
   unsigned max_height;
   float    aspect_ratio;
};

struct retro_system_timing {
   double fps;
   double sample_rate;
};

struct retro_system_av_info {
   struct retro_game_geometry geometry;
   struct retro_system_timing timing;
};

struct retro_game_info {
   const char *path;
   const void *data;
   size_t      size;
   const char *meta;
};

struct retro_variable {
   const char *key;
   const char *value;
};

struct retro_core_option_display {
   const char *key;
   bool visible;
};

enum retro_log_level {
   RETRO_LOG_DEBUG = 0,
   RETRO_LOG_INFO,
   RETRO_LOG_WARN,
   RETRO_LOG_ERROR,
   RETRO_LOG_DUMMY = INT32_MAX
};

typedef void (*retro_log_printf_t)(enum retro_log_level level, const char *fmt, ...);

struct retro_log_callback {
   retro_log_printf_t log;
};

/* Core Callbacks */
typedef bool (*retro_environment_t)(unsigned cmd, void *data);
typedef void (*retro_video_refresh_t)(const void *data, unsigned width, unsigned height, size_t pitch);
typedef void (*retro_audio_sample_t)(int16_t left, int16_t right);
typedef size_t (*retro_audio_sample_batch_t)(const int16_t *data, size_t frames);
typedef void (*retro_input_poll_t)(void);
typedef int16_t (*retro_input_state_t)(unsigned port, unsigned device, unsigned index, unsigned id);

#ifdef __cplusplus
}
#endif

#endif
